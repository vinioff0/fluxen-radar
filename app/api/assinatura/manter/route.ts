import { keepSubscription } from "@/lib/card-portal";
import { cardSubscription } from "@/lib/plan-change";
import { stripeConfigured } from "@/lib/stripe";
import { supabaseAdmin, supabaseAdminConfigured } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * POST /api/assinatura/manter: quem cancelou o cartão e ainda está no período pago volta a renovar.
 * Depois que o período termina não dá mais: é preciso assinar de novo.
 */
export async function POST() {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ erro: "Entre na sua conta." }, { status: 401 });
  if (!stripeConfigured() || !supabaseAdminConfigured()) {
    return Response.json({ erro: "O pagamento on-line ainda não está ligado." }, { status: 503 });
  }

  try {
    const { data: row, error } = await supabaseAdmin()
      .from("subscriptions")
      .select("current_period_end")
      .eq("user_id", auth.user.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const s = await cardSubscription(auth.user.id);
    // A data do banco também conta: num reembolso o acesso termina antes do período da Stripe.
    const inPaidPeriod = row && new Date(row.current_period_end) > new Date();
    if (!s || s.status !== "active" || !inPaidPeriod) {
      return Response.json({ erro: "O período pago já terminou. Para voltar, assine de novo." }, { status: 409 });
    }
    await keepSubscription(s);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("[api/assinatura/manter]", err instanceof Error ? err.message : err);
    return Response.json({ erro: "Não foi possível falar com o sistema de pagamento. Tente de novo em instantes." }, { status: 502 });
  }
}
