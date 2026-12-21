import Stripe from "stripe";
import type { BillingCycle, PlanId } from "./plans";

/**
 * Stripe no servidor. SÓ PARA O SERVIDOR (usa a chave secreta).
 *
 * Variáveis (.env.local):
 *   STRIPE_SECRET_KEY                   sk_test_... (teste) ou sk_live_... (valendo). Sem NEXT_PUBLIC_.
 *   NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY  pk_test_... ou pk_live_... (pode ir ao navegador: é pública)
 *   STRIPE_WEBHOOK_SECRET               whsec_... do webhook (painel da Stripe ou "stripe listen")
 *
 * Modelo de cobrança (contas da Stripe no Brasil não têm Pix recorrente):
 *   - cartão: assinatura que renova sozinha (mensal ou anual);
 *   - Pix: pagamento avulso que libera 30 dias ou 1 ano, sem renovação automática.
 */

let client: Stripe | null = null;

export function stripeConfigured() {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);
}

export function stripe(): Stripe {
  if (typeof window !== "undefined") throw new Error("A Stripe com chave secreta só pode ser usada no servidor.");
  if (!client) client = new Stripe(process.env.STRIPE_SECRET_KEY!, { appInfo: { name: "Fluxen Radar" } });
  return client;
}

/** Dados que viajam em metadata do Pix: é deles que o webhook tira o que liberar. */
export type BillingMetadata = {
  user_id: string;
  plan_id: PlanId;
  cycle: BillingCycle;
  price_cents: string;
  kind: "pix";
  /** cupom usado neste pagamento (ex.: FLUXENOFF); ausente sem cupom */
  coupon?: string;
  /** Troca de plano (lib/pix-change.ts): price_cents é o preço cheio do plano; cobrado, o valor deste Pix. */
  troca?: "1";
  cobrado?: string;
  credito?: string;
  /** plano e fim do período sobre os quais o crédito foi calculado */
  base_plano?: string;
  base_fim?: string;
};

export function readMetadata(m: Stripe.Metadata | null | undefined): BillingMetadata | null {
  if (!m?.user_id || !m.plan_id || !m.cycle || !m.price_cents || !m.kind) return null;
  if (m.plan_id !== "essencial" && m.plan_id !== "pro") return null;
  if (m.cycle !== "mensal" && m.cycle !== "anual") return null;
  if (m.kind !== "pix") return null;
  return m as unknown as BillingMetadata;
}

/**
 * Metadata da assinatura no cartão: só de quem ela é e o cupom usado. Plano, ciclo e valor NÃO ficam
 * aqui: depois de uma troca de plano estariam velhos. Eles vêm do preço (planFromPrice).
 */
export type SubscriptionMetadata = { user_id: string; kind: "cartao"; coupon?: string };

export function readSubscriptionMetadata(m: Stripe.Metadata | null | undefined): SubscriptionMetadata | null {
  if (!m?.user_id || m.kind !== "cartao") return null;
  return { user_id: m.user_id, kind: "cartao", ...(m.coupon ? { coupon: m.coupon } : {}) };
}

/**
 * Plano, ciclo e valor de um preço da Stripe: pelo metadata (preços novos) ou pela lookup_key
 * "fluxen_<plano>_<ciclo>_<centavos>" (preços criados antes). null: não é um preço do Radar.
 */
export function planFromPrice(price: Stripe.Price): { planId: PlanId; cycle: BillingCycle; cents: number } | null {
  const key = /^fluxen_(essencial|pro)_(mensal|anual)_\d+$/.exec(price.lookup_key ?? "");
  const planId = price.metadata.plan_id ?? key?.[1];
  const cycle = price.metadata.cycle ?? key?.[2];
  if (planId !== "essencial" && planId !== "pro") return null;
  if (cycle !== "mensal" && cycle !== "anual") return null;
  if (price.unit_amount === null) return null;
  return { planId, cycle, cents: price.unit_amount };
}

/**
 * Preço recorrente na Stripe para o plano/ciclo/valor. Criado na primeira vez e achado depois pela
 * lookup_key; mudar o valor na tabela plans cria um preço novo (quem já assina mantém o antigo).
 */
export async function recurringPrice(planId: PlanId, planName: string, cycle: BillingCycle, cents: number) {
  const lookup = `fluxen_${planId}_${cycle}_${cents}`;
  const found = await stripe().prices.list({ lookup_keys: [lookup], active: true, limit: 1 });
  if (found.data[0]) return found.data[0].id;
  const price = await stripe().prices.create({
    currency: "brl",
    unit_amount: cents,
    recurring: { interval: cycle === "anual" ? "year" : "month" },
    lookup_key: lookup,
    metadata: { app: "fluxen-radar", plan_id: planId, cycle },
    product_data: { name: `Fluxen Radar ${planName} (${cycle})` },
  });
  return price.id;
}
