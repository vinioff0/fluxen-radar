import { addCycle, customerFor, CYCLE_DAYS } from "./billing";
import { ChangeError, newPrice, type Choice } from "./plan-change";
import type { BillingCycle, PlanId } from "./plans";
import { stripe, type BillingMetadata } from "./stripe";
import { supabaseAdmin } from "./supabase/admin";

/**
 * Troca de plano de quem paga no Pix. SÓ PARA O SERVIDOR (rota /api/assinatura/trocar).
 *
 * - Plano maior (ou do mensal para o anual): o que sobrou do plano atual vira crédito, descontado de um
 *   Pix novo. O período novo começa no dia do pagamento.
 * - Plano menor, ou do anual para o mensal: nada muda agora. O Pix não renova sozinho, então a pessoa
 *   assina o plano menor quando o período pago terminar.
 * Crédito e valor são calculados aqui; do navegador só vêm a escolha e o que a tela mostrou, para conferir.
 */

/** A prévia vale 30 minutos. */
const PREVIEW_SECONDS = 30 * 60;
const DAY_MS = 86_400_000;
/** Menor valor que a Stripe cobra em reais. */
const MIN_PIX_CENTS = 50;
/** Tempo para pagar o Pix antes de o código expirar. */
const PIX_EXPIRES_SECONDS = 60 * 60;

export type PixPlan = { planId: "essencial" | "pro"; cycle: BillingCycle; cents: number; end: Date };

/** O que a tela mostra. Valores em centavos. */
export type PixPreview = {
  metodo: "pix";
  /** agora: paga a diferença e vale hoje · fim: só depois do período pago · atendimento: o crédito cobre o plano novo */
  situacao: "agora" | "fim" | "atendimento";
  atual: { plano: PlanId; ciclo: BillingCycle; valor: number };
  /** preço do plano novo (com o cupom que a conta já usou) */
  novo: number;
  cupom: string | null;
  /** dias inteiros que sobram do plano atual */
  dias: number;
  credito: number;
  hoje: number;
  /** agora: até quando vale o plano novo · fim: quando termina o plano atual */
  ate: string;
  momento: number;
};

/** Plano pago por Pix desta conta, ainda valendo. O que vale é o banco, nunca o navegador. */
export async function pixPlan(userId: string): Promise<PixPlan | null> {
  const { data, error } = await supabaseAdmin()
    .from("subscriptions")
    .select("plan_id, status, billing_cycle, price_cents, current_period_end, payment_method, stripe_subscription_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data || data.payment_method !== "pix" || data.stripe_subscription_id || data.status !== "ativa") return null;
  if (data.plan_id !== "essencial" && data.plan_id !== "pro") return null;
  const end = new Date(data.current_period_end as string);
  if (!(end.getTime() > Date.now()) || !Number.isInteger(data.price_cents) || data.price_cents <= 0) return null;
  return { planId: data.plan_id, cycle: data.billing_cycle === "anual" ? "anual" : "mensal", cents: data.price_cents, end };
}

async function calculate(p: PixPlan, choice: Choice, userId: string, moment: number) {
  if (p.planId === choice.planId && p.cycle === choice.cycle) throw new ChangeError("mesmo_plano");
  const target = await newPrice(choice, userId);
  // Compara com o que a pessoa paga de verdade, não com o preço de tabela.
  const later = target.cents < p.cents || (p.cycle === "anual" && choice.cycle === "mensal");
  const days = Math.max(0, Math.floor((p.end.getTime() - moment * 1000) / DAY_MS));
  // O valor pago vale por dia: R$ 39 no mensal são 30 dias; dias somados por renovações antecipadas também contam.
  const credit = Math.floor((p.cents * days) / CYCLE_DAYS[p.cycle]);
  const due = target.cents - credit;
  const situacao: PixPreview["situacao"] = later ? "fim" : due < MIN_PIX_CENTS ? "atendimento" : "agora";
  const preview: PixPreview = {
    metodo: "pix",
    situacao,
    atual: { plano: p.planId, ciclo: p.cycle, valor: p.cents },
    novo: target.cents,
    cupom: target.coupon,
    dias: days,
    credito: credit,
    hoje: situacao === "agora" ? due : 0,
    ate: (situacao === "fim" ? p.end : addCycle(new Date(moment * 1000), choice.cycle)).toISOString(),
    momento: moment,
  };
  return { preview, name: target.name };
}

export async function previewPixChange(p: PixPlan, choice: Choice, userId: string) {
  return (await calculate(p, choice, userId, Math.floor(Date.now() / 1000))).preview;
}

/** Cancela os Pix ainda não pagos da conta: um código antigo pago depois da troca mudaria o plano de novo. */
async function cancelOpenPix(customer: string) {
  const open = await stripe().paymentIntents.list({ customer, limit: 20 });
  for (const intent of open.data) {
    const waiting = intent.status === "requires_action" || intent.status === "requires_payment_method";
    if (waiting && intent.metadata.kind === "pix") await stripe().paymentIntents.cancel(intent.id).catch(() => {});
  }
}

/** Cria o Pix da troca, com exatamente o valor que a tela mostrou. */
export async function confirmPixChange(
  p: PixPlan,
  choice: Choice,
  user: { id: string; email?: string },
  shown: { momento: unknown; hoje: unknown },
) {
  const now = Math.floor(Date.now() / 1000);
  const moment = shown.momento;
  if (typeof moment !== "number" || !Number.isInteger(moment) || moment < now - PREVIEW_SECONDS || moment > now) {
    throw new ChangeError("valor_mudou");
  }
  const { preview, name } = await calculate(p, choice, user.id, moment);
  if (preview.situacao !== "agora" || preview.hoje !== shown.hoje) throw new ChangeError("valor_mudou");

  const customer = await customerFor(user.id, user.email);
  await cancelOpenPix(customer);
  const metadata: BillingMetadata = {
    user_id: user.id,
    plan_id: choice.planId,
    cycle: choice.cycle,
    // Preço cheio do plano (o que vale nas próximas renovações); o valor cobrado fica separado.
    price_cents: String(preview.novo),
    kind: "pix",
    ...(preview.cupom ? { coupon: preview.cupom } : {}),
    troca: "1",
    cobrado: String(preview.hoje),
    credito: String(preview.credito),
    base_plano: p.planId,
    base_fim: p.end.toISOString(),
  };
  const intent = await stripe().paymentIntents.create({
    amount: preview.hoje,
    currency: "brl",
    customer,
    description: `Fluxen Radar: troca para o plano ${name} (${choice.cycle}) via Pix, com crédito de ${preview.dias} dias`,
    allowed_payment_method_types: ["pix"],
    payment_method_options: { pix: { expires_after_seconds: PIX_EXPIRES_SECONDS } },
    metadata,
  });
  return { id: intent.id, clientSecret: intent.client_secret, valor: preview.hoje };
}
