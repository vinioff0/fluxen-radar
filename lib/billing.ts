import type Stripe from "stripe";
import { markCouponUsed } from "./coupons";
import type { BillingCycle } from "./plans";
import { supabaseAdmin } from "./supabase/admin";
import { planFromPrice, readMetadata, readSubscriptionMetadata, stripe } from "./stripe";

/**
 * Liberar e encerrar planos a partir da Stripe. SÓ PARA O SERVIDOR.
 * Usado pelo webhook e pela confirmação logo depois do pagamento (/api/assinatura/confirmar),
 * para o plano aparecer na hora mesmo antes do webhook chegar. Tudo aqui pode rodar mais de uma vez.
 */

/** Folga depois do fim do período, para a renovação do cartão não cortar o acesso no dia. */
const GRACE_DAYS = 3;

/** Dias que um Pix libera. O anual vale 1 ano; para o crédito de uma troca, 365 dias. */
export const CYCLE_DAYS: Record<BillingCycle, number> = { mensal: 30, anual: 365 };

export function addCycle(start: Date, cycle: BillingCycle) {
  const end = new Date(start);
  if (cycle === "anual") end.setUTCFullYear(end.getUTCFullYear() + 1);
  else end.setUTCDate(end.getUTCDate() + CYCLE_DAYS.mensal);
  return end;
}

/** Cliente da conta na Stripe (criado no primeiro pagamento). */
export async function customerFor(userId: string, email: string | undefined) {
  const db = supabaseAdmin();
  const { data } = await db.from("billing_customers").select("stripe_customer_id").eq("user_id", userId).maybeSingle();
  if (data?.stripe_customer_id) return data.stripe_customer_id as string;
  // pt-BR: recibos, faturas e e-mails da Stripe em português.
  const customer = await stripe().customers.create({ email, preferred_locales: ["pt-BR"], metadata: { user_id: userId } });
  const { error } = await db
    .from("billing_customers")
    .upsert({ user_id: userId, stripe_customer_id: customer.id }, { onConflict: "user_id" });
  if (error) throw new Error(`gravar cliente: ${error.message}`);
  return customer.id;
}

type Result = "plano liberado" | "ignorado" | "já processado" | "atrasada" | "cancelada" | "acesso encerrado";

function addGrace(date: Date) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + GRACE_DAYS);
  return d;
}

async function currentRow(userId: string) {
  const { data, error } = await supabaseAdmin()
    .from("subscriptions")
    .select("plan_id, status, current_period_start, current_period_end, stripe_subscription_id, payment_method")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as {
    plan_id: string;
    status: string;
    current_period_start: string;
    current_period_end: string;
    stripe_subscription_id: string | null;
    payment_method: string | null;
  } | null;
}

/** Plano liberado pelo atendimento (cortesia). Um pagamento substitui a cortesia, em vez de somar a ela. */
const isCourtesy = (row: { payment_method: string | null; stripe_subscription_id: string | null }) =>
  !row.stripe_subscription_id && row.payment_method !== "pix" && row.payment_method !== "cartao";

/** Grava a assinatura da conta. renewsAt: data real da renovação (null quando não renova). */
async function saveSubscription(row: Record<string, unknown>, renewsAt: Date | null) {
  const db = supabaseAdmin();
  const full = { ...row, renews_at: renewsAt?.toISOString() ?? null };
  let { error } = await db.from("subscriptions").upsert(full, { onConflict: "user_id" });
  // Sem a coluna nova (supabase/09-troca-de-plano.sql ainda não rodou), quem pagou recebe o plano do mesmo jeito.
  if (error && (error.code === "PGRST204" || error.code === "42703") && error.message.includes("renews_at")) {
    console.error("[cobrança] falta a coluna renews_at: rode supabase/09-troca-de-plano.sql");
    ({ error } = await db.from("subscriptions").upsert(row, { onConflict: "user_id" }));
  }
  if (error) throw new Error(error.message);
}

function subscriptionIdOf(invoice: Stripe.Invoice) {
  const ref = invoice.parent?.subscription_details?.subscription;
  return typeof ref === "string" ? ref : ref?.id;
}

const isCanceling = (s: Stripe.Subscription) => s.cancel_at_period_end || s.cancel_at !== null;

/** Assinatura que não libera nada, mesmo com uma fatura antiga paga. */
const ENDED = new Set<Stripe.Subscription.Status>(["canceled", "incomplete_expired", "unpaid", "paused"]);

/** Reembolso total ou contestação. */
const isReversed = (c: Stripe.Charge) => c.disputed || c.refunded || (c.amount_refunded > 0 && c.amount_refunded >= c.amount);

/** O pagamento desta fatura foi devolvido? */
async function wasReversed(invoiceId: string) {
  const { data } = await stripe().invoicePayments.list({
    invoice: invoiceId,
    status: "paid",
    limit: 10,
    expand: ["data.payment.payment_intent.latest_charge"],
  });
  return data.some((p) => {
    const intent = p.payment.payment_intent as Stripe.PaymentIntent | undefined;
    const charge = intent?.latest_charge as Stripe.Charge | null | undefined;
    return Boolean(charge && isReversed(charge));
  });
}

/** A conta já passou para outra assinatura mais nova, ainda viva? Então um aviso da antiga não vale mais. */
async function replacedByNewer(savedId: string | null | undefined, subscription: Stripe.Subscription) {
  if (!savedId || savedId === subscription.id) return false;
  const saved = await stripe().subscriptions.retrieve(savedId);
  return saved.created > subscription.created && (saved.status === "active" || saved.status === "past_due");
}

/**
 * Fatura paga de uma assinatura no cartão: libera o que está na assinatura AGORA, na Stripe.
 * Plano, ciclo e valor vêm do preço; o período vem do item (faturas de troca têm linhas proporcionais).
 */
export async function applyPaidInvoice(invoice: Stripe.Invoice): Promise<Result> {
  if (invoice.status !== "paid") return "ignorado";
  const subscriptionId = subscriptionIdOf(invoice);
  if (!subscriptionId) return "ignorado";
  const subscription = await stripe().subscriptions.retrieve(subscriptionId, { expand: ["latest_invoice"] });
  const meta = readSubscriptionMetadata(subscription.metadata);
  if (!meta || ENDED.has(subscription.status)) return "ignorado";

  const item = subscription.items.data[0];
  const plan = item && planFromPrice(item.price);
  // Alguém pagou e não sabemos o quê: melhor falhar (a Stripe repete o aviso) do que liberar errado.
  if (!plan) throw new Error(`preço desconhecido na assinatura ${subscription.id}`);

  // O período atual está pago? A Stripe abre o período novo antes de cobrar a renovação, e um aviso
  // atrasado de uma fatura antiga não pode liberar um mês que ainda não foi pago.
  const latest = subscription.latest_invoice as Stripe.Invoice | null;
  const coversPeriod = invoice.lines.data.some((l) => l.period.end >= item.current_period_end);
  if (latest?.status !== "paid" && !coversPeriod) return "ignorado";

  // Pagamento devolvido ou contestado não libera de novo (aviso repetido, ou a tela pedindo para conferir).
  if (await wasReversed(latest?.status === "paid" ? latest.id : invoice.id)) return "ignorado";

  const current = await currentRow(meta.user_id);
  if (await replacedByNewer(current?.stripe_subscription_id, subscription)) return "ignorado";

  const renewsAt = new Date(item.current_period_end * 1000);
  let end = addGrace(renewsAt);
  // Nunca encurta um período que ainda vale (a cortesia não conta: o pagamento a substitui).
  const currentEnd = current && !isCourtesy(current) ? new Date(current.current_period_end) : null;
  if (currentEnd && currentEnd > new Date() && currentEnd > end) end = currentEnd;

  await saveSubscription(
    {
      user_id: meta.user_id,
      plan_id: plan.planId,
      status: isCanceling(subscription) ? "cancelada" : "ativa",
      billing_cycle: plan.cycle,
      price_cents: plan.cents,
      current_period_start: new Date(item.current_period_start * 1000).toISOString(),
      current_period_end: end.toISOString(),
      stripe_subscription_id: subscription.id,
      payment_method: "cartao",
    },
    renewsAt,
  );
  if (meta.coupon) await markCouponUsed(meta.coupon, meta.user_id, subscription.id);
  return "plano liberado";
}

/**
 * Pix pago: soma 30 dias (ou 1 ano) ao que ainda faltar do plano. Cada Pix só conta uma vez.
 * Pix de troca de plano: o plano novo começa agora (o que sobrava do antigo já virou desconto).
 */
export async function applyPaidPix(intent: Stripe.PaymentIntent): Promise<Result> {
  if (intent.status !== "succeeded") return "ignorado";
  const meta = readMetadata(intent.metadata);
  if (!meta) return "ignorado";

  const db = supabaseAdmin();
  const marker = `pix:${intent.id}`;
  const { error: markError } = await db.from("billing_events").insert({ id: marker, event: "pix.aplicado", resource_id: intent.id });
  if (markError) {
    if (markError.code === "23505") return "já processado";
    throw new Error(markError.message);
  }

  try {
    const now = new Date();
    const current = await currentRow(meta.user_id);
    const currentEnd = current && !isCourtesy(current) ? new Date(current.current_period_end) : null;
    const samePlanActive = Boolean(currentEnd && currentEnd > now && current?.plan_id === meta.plan_id);
    let start = samePlanActive ? currentEnd! : now;
    let end = addCycle(start, meta.cycle);
    if (meta.troca === "1") {
      // O crédito foi calculado sobre este plano e esta data. Se não batem mais (outro pagamento entrou
      // antes), o crédito já não existe: o valor pago vira dias do plano novo, no preço dele.
      const baseEnd = meta.base_fim ? new Date(meta.base_fim).getTime() : NaN;
      const sameBase =
        current?.payment_method === "pix" &&
        current.plan_id === meta.base_plano &&
        Math.abs(new Date(current.current_period_end).getTime() - baseEnd) < 1000;
      if (sameBase) {
        start = now;
        end = addCycle(now, meta.cycle);
      } else {
        console.error(`[cobrança] Pix de troca ${intent.id} chegou com outra base: convertido em dias`);
        const days = Math.floor((Number(meta.cobrado ?? intent.amount) / Number(meta.price_cents)) * CYCLE_DAYS[meta.cycle]);
        end = new Date(start.getTime() + Math.max(0, days) * 86_400_000);
      }
    }

    await saveSubscription(
      {
        user_id: meta.user_id,
        plan_id: meta.plan_id,
        status: "ativa",
        billing_cycle: meta.cycle,
        price_cents: Number(meta.price_cents),
        current_period_start: start === now ? now.toISOString() : current!.current_period_start,
        current_period_end: end.toISOString(),
        stripe_subscription_id: null,
        payment_method: "pix",
      },
      null,
    );
    if (meta.coupon) await markCouponUsed(meta.coupon, meta.user_id, intent.id);
    return "plano liberado";
  } catch (err) {
    // Desfaz a marca para a próxima tentativa (webhook repetido) conseguir aplicar.
    await db.from("billing_events").delete().eq("id", marker);
    throw err;
  }
}

/**
 * Cobrança do cartão falhou: mostra o aviso; o acesso continua até o fim do período + folga.
 * Só marca se a assinatura estiver mesmo atrasada na Stripe: uma troca de plano recusada também
 * gera "fatura não paga", mas a assinatura continua em dia.
 */
export async function markPastDue(invoice: Stripe.Invoice): Promise<Result> {
  const subscriptionId = subscriptionIdOf(invoice);
  if (!subscriptionId) return "ignorado";
  return syncSubscription(subscriptionId);
}

/**
 * Assinatura mudou (atrasou, foi cancelada ou reativada). Os avisos podem chegar fora de ordem,
 * então do aviso só se aproveita o id: a situação é sempre a atual, lida na Stripe.
 */
export async function syncSubscription(subscriptionId: string): Promise<Result> {
  const subscription = await stripe().subscriptions.retrieve(subscriptionId);
  const db = supabaseAdmin();
  if (subscription.status === "canceled") {
    // Encerrada de vez (fim do período, falha de cobrança ou cancelada pelo painel): acesso só até agora.
    const now = new Date().toISOString();
    const { error } = await db.from("subscriptions").update({ status: "cancelada" }).eq("stripe_subscription_id", subscription.id);
    if (error) throw new Error(error.message);
    const { error: endError } = await db
      .from("subscriptions")
      .update({ current_period_end: now })
      .eq("stripe_subscription_id", subscription.id)
      .gt("current_period_end", now);
    if (endError) throw new Error(endError.message);
    return "cancelada";
  }
  const late = subscription.status === "past_due" || subscription.status === "unpaid";
  if (subscription.status !== "active" && !late) return "ignorado";
  const status = isCanceling(subscription) ? "cancelada" : late ? "atrasada" : "ativa";
  const { error } = await db.from("subscriptions").update({ status }).eq("stripe_subscription_id", subscription.id);
  if (error) throw new Error(error.message);
  return status === "ativa" ? "ignorado" : status;
}

/** Reembolso total ou contestação: encerra o acesso na hora. */
export async function revokeForCharge(charge: Stripe.Charge): Promise<Result> {
  const customerId = typeof charge.customer === "string" ? charge.customer : charge.customer?.id;
  if (!customerId) return "ignorado";
  const db = supabaseAdmin();
  const { data: owner } = await db.from("billing_customers").select("user_id").eq("stripe_customer_id", customerId).maybeSingle();
  if (!owner) return "ignorado";
  if (!isReversed(charge)) return "ignorado";
  const { error } = await db
    .from("subscriptions")
    .update({ status: "cancelada", current_period_end: new Date().toISOString() })
    .eq("user_id", owner.user_id);
  if (error) throw new Error(error.message);
  return "acesso encerrado";
}
