import { requireAdmin } from "@/lib/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * POST /api/admin/plano: o dono libera ou tira um plano manualmente (cortesia, teste, pagamento por fora).
 * Corpo: { userId, acao: "liberar", plano: "essencial" | "pro", dias } ou { userId, acao: "remover" }.
 * Assinaturas no cartão são da Stripe: para não ficarem diferentes, essas se mexem pela Stripe.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = 86_400_000;

export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = (await request.json().catch(() => null)) as {
    userId?: string;
    acao?: string;
    plano?: string;
    dias?: number;
  } | null;
  if (!body?.userId || !UUID.test(body.userId)) return Response.json({ erro: "Conta inválida." }, { status: 400 });

  const db = supabaseAdmin();
  const { data: current, error: readError } = await db
    .from("subscriptions")
    .select("plan_id, status, current_period_end, stripe_subscription_id, payment_method")
    .eq("user_id", body.userId)
    .maybeSingle();
  if (readError) {
    console.error("[api/admin/plano]", readError.message);
    return Response.json({ erro: "Não foi possível ler a assinatura." }, { status: 503 });
  }

  const now = Date.now();
  const valid = current ? new Date(current.current_period_end).getTime() > now : false;
  if (current?.stripe_subscription_id && current.payment_method === "cartao" && current.status !== "cancelada" && valid) {
    return Response.json(
      { erro: "Esta conta paga no cartão. Para mudar ou cancelar, use o painel da Stripe; o Radar acompanha sozinho." },
      { status: 409 },
    );
  }

  if (body.acao === "remover") {
    if (!current || !valid) return Response.json({ ok: true });
    const { error } = await db
      .from("subscriptions")
      .update({ status: "cancelada", current_period_end: new Date(now).toISOString() })
      .eq("user_id", body.userId);
    if (error) {
      console.error("[api/admin/plano]", error.message);
      return Response.json({ erro: "Não foi possível tirar o plano." }, { status: 503 });
    }
    return Response.json({ ok: true });
  }

  if (body.acao !== "liberar") return Response.json({ erro: "Ação inválida." }, { status: 400 });
  const plano = body.plano;
  const dias = Math.round(Number(body.dias));
  if (plano !== "essencial" && plano !== "pro") return Response.json({ erro: "Escolha Essencial ou Pro." }, { status: 400 });
  if (!Number.isFinite(dias) || dias < 1 || dias > 730) return Response.json({ erro: "Escolha de 1 a 730 dias." }, { status: 400 });

  // Mesmo plano ainda valendo: soma os dias ao fim atual.
  const from = current && valid && current.plan_id === plano ? new Date(current.current_period_end).getTime() : now;
  const { error } = await db.from("subscriptions").upsert(
    {
      user_id: body.userId,
      plan_id: plano,
      status: "ativa",
      billing_cycle: dias >= 365 ? "anual" : "mensal",
      price_cents: 0,
      current_period_start: new Date(now).toISOString(),
      current_period_end: new Date(from + dias * DAY).toISOString(),
      payment_method: "manual",
      stripe_subscription_id: null,
    },
    { onConflict: "user_id" },
  );
  if (error) {
    console.error("[api/admin/plano]", error.message);
    return Response.json({ erro: "Não foi possível liberar o plano." }, { status: 503 });
  }
  return Response.json({ ok: true });
}
