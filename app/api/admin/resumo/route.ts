import type { User } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * GET /api/admin/resumo: números do SaaS e lista de contas. Só para a conta de dono.
 * Lê com a chave secreta (ignora o RLS), por isso confere o dono antes de tudo.
 */

type SubRow = {
  user_id: string;
  plan_id: string;
  status: "ativa" | "cancelada" | "atrasada";
  billing_cycle: "mensal" | "anual";
  price_cents: number;
  current_period_end: string;
  renews_at?: string | null;
  payment_method: "cartao" | "pix" | "manual" | null;
  stripe_subscription_id: string | null;
  created_at: string;
};

const DAY = 86_400_000;

/** Início do mês corrente no horário de Brasília (UTC-3). */
function monthStartSaoPaulo(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).formatToParts(now);
  const y = Number(parts.find((p) => p.type === "year")!.value);
  const m = Number(parts.find((p) => p.type === "month")!.value);
  return new Date(Date.UTC(y, m - 1, 1, 3, 0, 0));
}

async function allUsers(): Promise<User[]> {
  const db = supabaseAdmin();
  const out: User[] = [];
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(error.message);
    out.push(...data.users);
    if (data.users.length < 1000) break;
  }
  return out;
}

function countBy(rows: { user_id: string }[] | null) {
  const map = new Map<string, number>();
  for (const r of rows ?? []) map.set(r.user_id, (map.get(r.user_id) ?? 0) + 1);
  return map;
}

export async function GET() {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const db = supabaseAdmin();
  const now = new Date();
  const month = monthStartSaoPaulo(now).toISOString();

  try {
    const [users, subs, searches, ai, leads, profiles] = await Promise.all([
      allUsers(),
      db
        .from("subscriptions")
        // "*": renews_at só existe depois do 09-troca-de-plano.sql; pedir pelo nome quebraria o painel antes disso.
        .select("*"),
      db.from("search_usage").select("user_id").gte("created_at", month).limit(100_000),
      db.from("ai_generations").select("user_id").gte("created_at", month).limit(100_000),
      db.from("leads").select("user_id").limit(200_000),
      db.from("profiles").select("user_id, offer"),
    ]);
    for (const r of [subs, searches, ai, leads, profiles]) if (r.error) throw new Error(r.error.message);

    const subByUser = new Map((subs.data as SubRow[]).map((s) => [s.user_id, s]));
    const searchesBy = countBy(searches.data);
    const aiBy = countBy(ai.data);
    const leadsBy = countBy(leads.data);
    const offerBy = new Map((profiles.data ?? []).map((p) => [p.user_id as string, (p.offer as string) ?? ""]));

    const hasAccess = (s: SubRow) =>
      now.getTime() < new Date(s.current_period_end).getTime() + (s.status === "atrasada" ? 7 * DAY : 0);

    let receitaMensalCents = 0;
    const totais = {
      contas: users.length,
      novas7: 0,
      novas30: 0,
      ativas7: 0,
      pagantes: 0,
      cortesias: 0,
      porPlano: { essencial: 0, pro: 0 } as Record<string, number>,
      porMetodo: { cartao: 0, pix: 0, manual: 0 } as Record<string, number>,
      vaoCancelar: 0,
      atrasadas: 0,
      vencemEm7: 0,
      receitaMensalCents: 0,
      buscasMes: searches.data?.length ?? 0,
      iaMes: ai.data?.length ?? 0,
      leads: leads.data?.length ?? 0,
    };

    const contas = users.map((u) => {
      const created = new Date(u.created_at).getTime();
      if (now.getTime() - created <= 7 * DAY) totais.novas7++;
      if (now.getTime() - created <= 30 * DAY) totais.novas30++;
      if (u.last_sign_in_at && now.getTime() - new Date(u.last_sign_in_at).getTime() <= 7 * DAY) totais.ativas7++;

      const s = subByUser.get(u.id);
      const access = s ? hasAccess(s) : false;
      if (s && access) {
        if (s.price_cents > 0) {
          totais.pagantes++;
          totais.porPlano[s.plan_id] = (totais.porPlano[s.plan_id] ?? 0) + 1;
          if (s.status === "ativa") receitaMensalCents += s.billing_cycle === "anual" ? Math.round(s.price_cents / 12) : s.price_cents;
        } else {
          totais.cortesias++;
        }
        const metodo = s.payment_method ?? "manual";
        totais.porMetodo[metodo] = (totais.porMetodo[metodo] ?? 0) + 1;
        if (s.status === "cancelada") totais.vaoCancelar++;
        if (s.status === "atrasada") totais.atrasadas++;
        if (s.status !== "atrasada" && new Date(s.current_period_end).getTime() - now.getTime() <= 7 * DAY) totais.vencemEm7++;
      }

      return {
        id: u.id,
        email: u.email ?? "(sem e-mail)",
        criadaEm: u.created_at,
        ultimoAcesso: u.last_sign_in_at ?? null,
        confirmada: Boolean(u.email_confirmed_at),
        plano: s && access ? s.plan_id : "gratis",
        status: s && access ? s.status : null,
        ciclo: s && access ? s.billing_cycle : null,
        precoCents: s && access ? s.price_cents : 0,
        fim: s && access ? ((s.payment_method === "cartao" && s.renews_at) || s.current_period_end) : null,
        metodo: s && access ? (s.payment_method ?? "manual") : null,
        buscasMes: searchesBy.get(u.id) ?? 0,
        iaMes: aiBy.get(u.id) ?? 0,
        leads: leadsBy.get(u.id) ?? 0,
        oferta: offerBy.get(u.id) ?? "",
      };
    });

    totais.receitaMensalCents = receitaMensalCents;

    // Cupom FLUXENOFF (supabase/07-precos-e-cupom.sql). Sem a tabela, o painel segue sem este número.
    let cupom: { codigo: string; usados: number; total: number } | null = null;
    const { data: coupon } = await db.from("coupons").select("code, max_uses").eq("code", "FLUXENOFF").maybeSingle();
    if (coupon) {
      const { count } = await db
        .from("coupon_redemptions")
        .select("user_id", { count: "exact", head: true })
        .eq("coupon_code", coupon.code)
        .eq("status", "usado");
      cupom = { codigo: coupon.code as string, usados: count ?? 0, total: coupon.max_uses as number };
    }

    contas.sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));

    return Response.json(
      { geradoEm: now.toISOString(), inicioDoMes: month, totais, contas, cupom },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/admin/resumo]", err instanceof Error ? err.message : err);
    return Response.json({ erro: "Não foi possível carregar os números agora." }, { status: 503 });
  }
}
