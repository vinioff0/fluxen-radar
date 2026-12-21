import Stripe from "stripe";
import { applyPaidInvoice } from "./billing";
import { moveCardToCustomer } from "./card-portal";
import { couponCents, usedCouponPrices } from "./coupons";
import type { BillingCycle, PlanId } from "./plans";
import { planFromPrice, readSubscriptionMetadata, recurringPrice, stripe } from "./stripe";
import { supabaseAdmin } from "./supabase/admin";

/**
 * Troca de plano de quem paga no cartão. SÓ PARA O SERVIDOR (rota /api/assinatura/trocar).
 *
 * - A nova cobrança é maior ou igual à atual: vale na hora e cobra só a diferença proporcional.
 * - É menor, ou vai do anual para o mensal: fica agendada para o fim do período já pago.
 * Tudo é recalculado aqui; do navegador só se aproveita a escolha e o que a tela mostrou, para conferir.
 */

/** A prévia vale 30 minutos: depois disso, o valor proporcional já é outro. */
const PREVIEW_SECONDS = 30 * 60;

export type ChangeErrorCode =
  | "sem_assinatura"
  | "mesmo_plano"
  | "plano_invalido"
  | "atrasada"
  | "cancelada"
  | "troca_agendada"
  | "valor_mudou"
  | "cartao_recusado"
  | "incerta";

const MESSAGES: Record<ChangeErrorCode, [status: number, message: string]> = {
  sem_assinatura: [404, "Você não tem um plano pago para trocar."],
  mesmo_plano: [409, "Você já está neste plano."],
  plano_invalido: [400, "Escolha um plano válido."],
  atrasada: [409, "A última cobrança do seu cartão não passou. Atualize o cartão na página Planos antes de trocar de plano."],
  cancelada: [409, "Sua assinatura está cancelada e termina no fim do período pago. Para trocar de plano, toque antes em Manter minha assinatura, na página Planos."],
  troca_agendada: [409, "Você já tem uma mudança de plano agendada. Desfaça essa mudança antes de escolher outra."],
  valor_mudou: [409, "O valor foi atualizado e nada foi cobrado. Confira o novo valor antes de confirmar."],
  cartao_recusado: [402, "O cartão foi recusado. Nada foi cobrado e seu plano continua o mesmo."],
  incerta: [502, "Não conseguimos confirmar o resultado. Confira seu plano antes de tentar de novo."],
};

export class ChangeError extends Error {
  code: ChangeErrorCode;
  status: number;
  constructor(code: ChangeErrorCode) {
    super(MESSAGES[code][1]);
    this.code = code;
    this.status = MESSAGES[code][0];
  }
}

export type Choice = { planId: "essencial" | "pro"; cycle: BillingCycle };
type ScheduledChange = { plano: PlanId; ciclo: BillingCycle; em: string };
/** O que a tela mostra e devolve ao confirmar. Valores em centavos. */
export type Preview = {
  agendada: boolean;
  hoje: number;
  atual: { plano: PlanId; ciclo: BillingCycle; valor: number };
  recorrente: number;
  cupom: string | null;
  proxima: string;
  cartao: string | null;
  momento: number;
};
export type ChangeResult =
  | { situacao: "feita" | "agendada"; id: string }
  | { situacao: "confirmar"; id: string; clientSecret: string };

const iso = (seconds: number) => new Date(seconds * 1000).toISOString();
const idOf = (ref: string | { id: string } | null | undefined) => (typeof ref === "string" ? ref : (ref?.id ?? null));

/** Assinatura no cartão desta conta, lida agora na Stripe. O id vem do banco, nunca do navegador. */
export async function cardSubscription(userId: string): Promise<Stripe.Subscription | null> {
  const { data, error } = await supabaseAdmin()
    .from("subscriptions")
    .select("stripe_subscription_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.stripe_subscription_id) return null;
  const s = await stripe().subscriptions.retrieve(data.stripe_subscription_id as string, {
    expand: ["default_payment_method", "customer.invoice_settings.default_payment_method", "schedule.phases.items.price"],
  });
  if (readSubscriptionMetadata(s.metadata)?.user_id !== userId) return null;
  return s.status === "canceled" || s.status === "incomplete" || s.status === "incomplete_expired" ? null : s;
}

/** Mudança marcada para o fim do período (null: não há, ou a agenda já cumpriu a troca). */
export function scheduledChange(s: Stripe.Subscription): ScheduledChange | null {
  const schedule = s.schedule as Stripe.SubscriptionSchedule | null;
  const currentEnd = schedule?.current_phase?.end_date;
  const next = currentEnd ? schedule.phases.find((p) => p.start_date >= currentEnd) : undefined;
  const plan = next && planFromPrice(next.items[0].price as Stripe.Price);
  return next && plan ? { plano: plan.planId, ciclo: plan.cycle, em: iso(next.start_date) } : null;
}

export async function undoChange(s: Stripe.Subscription) {
  const schedule = idOf(s.schedule);
  if (schedule) await stripe().subscriptionSchedules.release(schedule);
}

/** Anula a fatura de uma troca que não foi paga, para ela não ser cobrada depois. O plano atual não muda. */
export async function voidPendingChange(s: Stripe.Subscription) {
  const invoice = idOf(s.latest_invoice);
  if (s.pending_update && invoice) await stripe().invoices.voidInvoice(invoice);
}

function cardLast4(s: Stripe.Subscription) {
  const customer = s.customer as Stripe.Customer;
  const method = (s.default_payment_method ?? customer.invoice_settings?.default_payment_method) as Stripe.PaymentMethod | null;
  return method?.card?.last4 ?? null;
}

/** Preço do plano novo: da tabela plans ou, para quem já usou um cupom, o preço fixo do cupom. */
export async function newPrice({ planId, cycle }: Choice, userId: string) {
  const { data: plan, error } = await supabaseAdmin()
    .from("plans")
    .select("name, price_month_cents, price_year_cents, active")
    .eq("id", planId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const full: number | null = plan ? (cycle === "anual" ? plan.price_year_cents : plan.price_month_cents) : null;
  if (!plan?.active || !full) throw new ChangeError("plano_invalido");
  const coupon = await usedCouponPrices(userId);
  const discounted = couponCents(coupon?.prices, planId, cycle);
  const withCoupon = discounted !== null && discounted < full;
  return { cents: withCoupon ? discounted : full, name: plan.name as string, coupon: withCoupon ? coupon!.code : null };
}

/** Confere se dá para trocar e deixa a assinatura limpa: sem agenda já cumprida nem tentativa anterior pendurada. */
async function prepare(s: Stripe.Subscription) {
  if (s.cancel_at_period_end || s.cancel_at !== null) throw new ChangeError("cancelada");
  if (s.status !== "active") throw new ChangeError("atrasada");
  if (scheduledChange(s)) throw new ChangeError("troca_agendada");
  await undoChange(s);
  await voidPendingChange(s);
}

async function calculate(s: Stripe.Subscription, choice: Choice, userId: string, moment: number) {
  const item = s.items.data[0];
  const current = planFromPrice(item.price);
  if (!current) throw new Error(`preço desconhecido na assinatura ${s.id}`);
  if (current.planId === choice.planId && current.cycle === choice.cycle) throw new ChangeError("mesmo_plano");

  const target = await newPrice(choice, userId);
  const priceId = await recurringPrice(choice.planId, target.name, choice.cycle, target.cents);
  // Compara com o que a pessoa paga de verdade hoje, não com o preço de tabela.
  const scheduled = target.cents < current.cents || (current.cycle === "anual" && choice.cycle === "mensal");
  const base = {
    agendada: scheduled,
    atual: { plano: current.planId, ciclo: current.cycle, valor: current.cents },
    recorrente: target.cents,
    cupom: target.coupon,
    cartao: cardLast4(s),
    momento: moment,
  };
  if (scheduled) {
    const preview: Preview = { ...base, hoje: 0, proxima: iso(item.current_period_end) };
    return { priceId, preview };
  }

  const invoice = await stripe().invoices.createPreview({
    customer: idOf(s.customer)!,
    subscription: s.id,
    subscription_details: {
      items: [{ id: item.id, price: priceId, quantity: 1 }],
      proration_behavior: "always_invoice",
      proration_date: moment,
    },
  });
  // Quando termina o período que esta cobrança paga (do mensal para o anual, a Stripe abre um período novo).
  const paidUntil = Math.max(...invoice.lines.data.map((l) => l.period.end));
  const preview: Preview = {
    ...base,
    hoje: invoice.amount_due,
    proxima: iso(paidUntil),
  };
  return { priceId, preview };
}

export async function previewChange(s: Stripe.Subscription, choice: Choice, userId: string): Promise<Preview> {
  await prepare(s);
  const moment = Math.max(Math.floor(Date.now() / 1000), s.items.data[0].current_period_start);
  return (await calculate(s, choice, userId, moment)).preview;
}

/** O que a tela mostrou (vem do navegador: serve só para conferir). */
export type Shown = { momento: unknown; hoje: unknown; recorrente: unknown; agendada: unknown };

export async function confirmChange(s: Stripe.Subscription, choice: Choice, userId: string, shown: Shown): Promise<ChangeResult> {
  await prepare(s);
  const now = Math.floor(Date.now() / 1000);
  const start = s.items.data[0].current_period_start;
  const moment = shown.momento;
  if (typeof moment !== "number" || !Number.isInteger(moment)) throw new ChangeError("valor_mudou");
  if (moment < Math.max(start, now - PREVIEW_SECONDS) || moment > Math.max(start, now)) throw new ChangeError("valor_mudou");

  // Só cobra exatamente o que a pessoa viu.
  const { priceId, preview } = await calculate(s, choice, userId, moment);
  if (shown.hoje !== preview.hoje || shown.recorrente !== preview.recorrente || shown.agendada !== preview.agendada) {
    throw new ChangeError("valor_mudou");
  }
  if (!preview.agendada) return chargeNow(s, priceId, moment);
  await schedule(s, priceId, choice.cycle);
  return { situacao: "agendada", id: s.id };
}

async function schedule(s: Stripe.Subscription, priceId: string, cycle: BillingCycle) {
  // O cartão fica no cliente: se a pessoa trocar de cartão antes da virada, a agenda usa o novo.
  await moveCardToCustomer(s);
  const created = await stripe().subscriptionSchedules.create({ from_subscription: s.id });
  try {
    const phase = created.phases[0];
    // Sem repetir os descontos em cada fase, a Stripe pode tirá-los da assinatura.
    const keep = {
      discounts: s.discounts.length ? s.discounts.map((d) => ({ discount: idOf(d)! })) : ("" as const),
      proration_behavior: "none" as const,
    };
    await stripe().subscriptionSchedules.update(created.id, {
      end_behavior: "release",
      proration_behavior: "none",
      phases: [
        { ...keep, items: [{ price: s.items.data[0].price.id, quantity: 1 }], start_date: phase.start_date, end_date: phase.end_date },
        { ...keep, items: [{ price: priceId, quantity: 1 }], duration: { interval: cycle === "anual" ? "year" : "month", interval_count: 1 } },
      ],
    });
  } catch (err) {
    // Não deixa a assinatura presa a uma agenda pela metade.
    await stripe().subscriptionSchedules.release(created.id);
    throw err;
  }
}

/** Cobra a diferença. O plano só muda na Stripe se o pagamento passar (pending_if_incomplete). */
async function chargeNow(s: Stripe.Subscription, priceId: string, moment: number): Promise<ChangeResult> {
  try {
    const updated = await stripe().subscriptions.update(
      s.id,
      {
        items: [{ id: s.items.data[0].id, price: priceId, quantity: 1 }],
        payment_behavior: "pending_if_incomplete",
        proration_behavior: "always_invoice",
        proration_date: moment,
        expand: ["latest_invoice"],
      },
      { idempotencyKey: `troca-${s.id}-${priceId}-${moment}` },
    );
    const invoice = updated.latest_invoice as Stripe.Invoice;
    if (!updated.pending_update) {
      // Libera já. Se o banco de dados falhar aqui, o aviso da Stripe (ou a tela, ao conferir) libera depois.
      await applyPaidInvoice(invoice).catch((err) => console.error("[troca] liberar:", err instanceof Error ? err.message : err));
      return { situacao: "feita", id: s.id };
    }

    const { data } = await stripe().invoicePayments.list({ invoice: invoice.id, limit: 10, expand: ["data.payment.payment_intent"] });
    const intents = data.map((p) => p.payment.payment_intent as Stripe.PaymentIntent | undefined);
    const toConfirm = intents.find((p) => p?.status === "requires_action");
    if (toConfirm?.client_secret) return { situacao: "confirmar", id: s.id, clientSecret: toConfirm.client_secret };
    if (intents.some((p) => p?.status === "processing")) return { situacao: "feita", id: s.id };
    await voidPendingChange(updated);
  } catch (err) {
    // A cobrança pode ter acontecido: não dá para afirmar que nada foi cobrado.
    console.error("[troca] cobrar:", err instanceof Error ? err.message : err);
    throw new ChangeError("incerta");
  }
  throw new ChangeError("cartao_recusado");
}
