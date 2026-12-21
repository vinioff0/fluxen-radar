import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Planos e uso — fonte única para a página de apresentação, o app e as rotas do servidor.
 *
 * - PLANS: valores de lançamento, usados para EXIBIR os planos (página inicial e /planos).
 *   Os limites que valem de verdade estão na tabela public.plans (supabase/03-planos.sql);
 *   se mudar um valor lá, mude aqui também para a vitrine continuar igual.
 * - readUsage(): plano em vigor + uso do mês, numa chamada (função SQL public.my_usage()).
 * - check*(): decisões de limite, usadas pelo servidor ANTES de chamar Google ou IA.
 */

export type PlanId = "gratis" | "essencial" | "pro";
export type BillingCycle = "mensal" | "anual";

export type PlanInfo = {
  id: PlanId;
  name: string;
  /** frase curta abaixo do nome */
  pitch: string;
  priceMonthCents: number;
  /** null: sem opção anual */
  priceYearCents: number | null;
  searchesPerMonth: number;
  /** null: o plano usa limite total (grátis) */
  aiPerMonth: number | null;
  aiLifetime: number | null;
  /** null: ilimitado */
  maxLeads: number | null;
};

export const PLANS: PlanInfo[] = [
  {
    id: "gratis",
    name: "Grátis",
    pitch: "Para conhecer o Radar na sua cidade.",
    priceMonthCents: 0,
    priceYearCents: null,
    searchesPerMonth: 5,
    aiPerMonth: null,
    aiLifetime: 3,
    maxLeads: 20,
  },
  {
    id: "essencial",
    name: "Essencial",
    pitch: "Para prospectar toda semana.",
    priceMonthCents: 4900,
    priceYearCents: 49000,
    searchesPerMonth: 60,
    aiPerMonth: 100,
    aiLifetime: null,
    maxLeads: null,
  },
  {
    id: "pro",
    name: "Pro",
    pitch: "Para quem vive de prospecção ou atende várias cidades.",
    priceMonthCents: 9700,
    priceYearCents: 97000,
    searchesPerMonth: 150,
    aiPerMonth: 400,
    aiLifetime: null,
    maxLeads: null,
  },
];

export const RESULTS_PER_SEARCH = 20;

export function planInfo(id: string): PlanInfo {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}

/** Próximo plano acima (para a mensagem de upgrade); undefined no plano mais alto. */
export function nextPlan(id: string): PlanInfo | undefined {
  const i = PLANS.findIndex((p) => p.id === id);
  return i >= 0 ? PLANS[i + 1] : undefined;
}

/** 3900 → "R$ 39"; 3250 → "R$ 32,50" */
export function formatPrice(cents: number) {
  const value = cents / 100;
  return `R$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** Linhas de recurso de cada plano, na mesma ordem em todos os cartões. */
export function planFeatures(p: PlanInfo): string[] {
  return [
    `${p.searchesPerMonth} buscas por mês`,
    p.aiLifetime !== null ? `${p.aiLifetime} mensagens com IA para testar` : `${p.aiPerMonth} mensagens com IA por mês`,
    p.maxLeads !== null ? `Até ${p.maxLeads} leads salvos` : "Leads salvos sem limite",
    "Mensagens prontas sem limite",
    p.id === "gratis"
      ? `${TEMPLATE_AI.gratis.limit} modelos de mensagem com IA`
      : `${TEMPLATE_AI[p.id].limit} modelos de mensagem com IA por mês`,
    "Leads em lista e em quadro",
    ...(p.id === "gratis" ? [] : ["Resultados e análise da prospecção"]),
  ];
}

/* ------------------------------ Uso ------------------------------ */

export type Usage = {
  planId: PlanId;
  planName: string;
  /** null: sem assinatura (plano grátis) */
  status: "ativa" | "cancelada" | "atrasada" | null;
  billingCycle: BillingCycle | null;
  priceCents: number | null;
  /** até quando o acesso vale (no cartão, tem dias de folga); para mostrar na tela, use shownEnd() */
  periodEnd: string | null;
  /** data real da renovação no cartão; null no Pix, no plano do atendimento ou sem o 09-troca-de-plano.sql */
  renewsAt: string | null;
  searchesPerMonth: number;
  aiPerMonth: number | null;
  aiLifetime: number | null;
  maxLeads: number | null;
  searchesUsed: number;
  aiUsedMonth: number;
  aiUsedTotal: number;
  leads: number;
};

type UsageRow = {
  plan_id: string;
  plan_name: string;
  status: Usage["status"];
  billing_cycle: BillingCycle | null;
  price_cents: number | null;
  current_period_end: string | null;
  searches_per_month: number;
  ai_per_month: number | null;
  ai_lifetime: number | null;
  max_leads: number | null;
  searches_used_month: number;
  ai_used_month: number;
  ai_used_total: number;
  leads_total: number;
  renews_at?: string | null;
};

export class UsageUnavailableError extends Error {}

/** Plano em vigor e uso do mês do usuário logado no cliente Supabase dado (navegador ou servidor). */
export async function readUsage(client: SupabaseClient): Promise<Usage> {
  const { data, error } = await client.rpc("my_usage");
  if (error) throw new UsageUnavailableError(error.message);
  const row = (Array.isArray(data) ? data[0] : data) as UsageRow | undefined;
  if (!row) throw new UsageUnavailableError("my_usage() não devolveu linha (tabela plans vazia?)");
  return {
    planId: planInfo(row.plan_id).id,
    planName: row.plan_name,
    status: row.status,
    billingCycle: row.billing_cycle,
    priceCents: row.price_cents,
    periodEnd: row.current_period_end,
    renewsAt: row.renews_at ?? null,
    searchesPerMonth: row.searches_per_month,
    aiPerMonth: row.ai_per_month,
    aiLifetime: row.ai_lifetime,
    maxLeads: row.max_leads,
    searchesUsed: row.searches_used_month,
    aiUsedMonth: row.ai_used_month,
    aiUsedTotal: row.ai_used_total,
    leads: row.leads_total,
  };
}

/** Data para mostrar em "Renova em" / "Acesso até": a real, sem os dias de folga do cartão. */
export function shownEnd(u: Usage): string | null {
  return u.renewsAt ?? u.periodEnd;
}

/** Mensagens com IA: quanto já usou e qual o teto, no período que vale para o plano. */
export function aiAllowance(u: Usage): { used: number; limit: number; period: "total" | "mes" } {
  if (u.aiLifetime !== null) return { used: u.aiUsedTotal, limit: u.aiLifetime, period: "total" };
  return { used: u.aiUsedMonth, limit: u.aiPerMonth ?? 0, period: "mes" };
}

/** Resultado de uma conferência de limite: ok, ou a mensagem para a interface e se há plano acima. */
export type LimitCheck = { ok: true; left: number } | { ok: false; message: string; upgrade: boolean };

function planLabel(u: Usage) {
  return u.planId === "gratis" ? "do plano grátis" : `do plano ${u.planName}`;
}

export function checkSearch(u: Usage): LimitCheck {
  const left = u.searchesPerMonth - u.searchesUsed;
  if (left > 0) return { ok: true, left };
  const up = nextPlan(u.planId);
  return {
    ok: false,
    upgrade: !!up,
    message: up
      ? `Você usou as ${u.searchesPerMonth} buscas ${planLabel(u)} deste mês. Assine o ${up.name} para buscar até ${up.searchesPerMonth} vezes por mês.`
      : `Você usou as ${u.searchesPerMonth} buscas ${planLabel(u)} deste mês. O limite volta no dia 1º.`,
  };
}

export function checkAi(u: Usage): LimitCheck {
  const { used, limit, period } = aiAllowance(u);
  if (used < limit) return { ok: true, left: limit - used };
  const up = nextPlan(u.planId);
  const head =
    period === "total"
      ? `Você usou as ${limit} mensagens com IA ${planLabel(u)}.`
      : `Você usou as ${limit} mensagens com IA ${planLabel(u)} deste mês.`;
  return {
    ok: false,
    upgrade: !!up,
    message: up
      ? `${head} Assine o ${up.name} para gerar até ${up.aiPerMonth} por mês. As mensagens prontas continuam liberadas.`
      : `${head} O limite volta no dia 1º. As mensagens prontas continuam liberadas.`,
  };
}

/* ------------------------- Página Mensagens ------------------------- */

/** Modelos gerados com IA na página Mensagens: grátis = total da conta; pagos = por mês. */
export const TEMPLATE_AI: Record<PlanId, { limit: number; period: "total" | "mes" }> = {
  gratis: { limit: 2, period: "total" },
  essencial: { limit: 30, period: "mes" },
  pro: { limit: 100, period: "mes" },
};

/** Modelos salvos: grátis até 2 (conferido no banco, supabase/08-mensagens.sql); pagos sem limite. */
export const MAX_TEMPLATES: Record<PlanId, number | null> = { gratis: 2, essencial: null, pro: null };

/** A página Resultados é dos planos pagos. */
export function hasResults(planId: PlanId) {
  return planId !== "gratis";
}

export function templateAiLimitMessage(planId: PlanId) {
  const t = TEMPLATE_AI[planId];
  const up = nextPlan(planId);
  const head =
    t.period === "total"
      ? `Você usou os ${t.limit} modelos com IA do plano grátis.`
      : `Você usou os ${t.limit} modelos com IA do seu plano neste mês.`;
  return up
    ? `${head} Assine o ${up.name} para gerar até ${TEMPLATE_AI[up.id].limit} por mês. Os modelos da biblioteca continuam liberados.`
    : `${head} O limite volta no dia 1º. Os modelos da biblioteca continuam liberados.`;
}

export function templateLimitMessage() {
  const up = nextPlan("gratis")!;
  return `O plano grátis guarda até ${MAX_TEMPLATES.gratis} modelos. Apague um ou assine o ${up.name} para salvar sem limite.`;
}

export function leadLimitMessage(maxLeads: number | null) {
  const up = nextPlan("gratis")!;
  return `Você chegou aos ${maxLeads ?? 20} leads do plano grátis. Assine o ${up.name} para salvar leads sem limite.`;
}
