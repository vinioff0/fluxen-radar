import { stripe, stripeConfigured } from "@/lib/stripe";
import { supabaseAdmin, supabaseAdminConfigured } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * POST /api/assinatura/cancelar: desliga a renovação do cartão na Stripe (cancel_at_period_end).
 * O acesso continua até o fim do período já pago. Sem multa.
 * Pagamentos por Pix não renovam sozinhos: não há o que cancelar.
 */
export async function POST() {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ erro: "Entre na sua conta." }, { status: 401 });
  if (!stripeConfigured() || !supabaseAdminConfigured()) {
    return Response.json({ erro: "Para cancelar, fale com a gente pelo WhatsApp ou por e-mail." }, { status: 503 });
  }

  const db = supabaseAdmin();
  const { data: sub, error } = await db
    .from("subscriptions")
    .select("status, current_period_end, stripe_subscription_id, payment_method")
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (error) {
    console.error("[api/assinatura/cancelar]", error.message);
    return Response.json({ erro: "Não foi possível cancelar agora. Tente de novo em instantes." }, { status: 503 });
  }
  if (!sub || sub.status === "cancelada") return Response.json({ erro: "Você não tem assinatura ativa." }, { status: 400 });
  if (sub.payment_method === "pix") {
    return Response.json({ erro: "Pagamentos por Pix não renovam sozinhos: o plano simplesmente termina na data mostrada." }, { status: 400 });
  }
  if (!sub.stripe_subscription_id) {
    return Response.json({ erro: "Sua assinatura foi feita pelo atendimento. Para cancelar, fale com a gente." }, { status: 400 });
  }

  // Data real do fim do período pago (a do banco tem dias de folga).
  let accessUntil: string = sub.current_period_end;
  try {
    const current = await stripe().subscriptions.retrieve(sub.stripe_subscription_id);
    // Com uma troca agendada, a Stripe recusa o cancelamento: a agenda sai antes (a troca deixa de valer).
    const schedule = typeof current.schedule === "string" ? current.schedule : current.schedule?.id;
    if (schedule) await stripe().subscriptionSchedules.release(schedule);
    const updated = await stripe().subscriptions.update(sub.stripe_subscription_id, { cancel_at_period_end: true });
    const end = updated.items.data[0]?.current_period_end;
    if (end) accessUntil = new Date(end * 1000).toISOString();
  } catch (err) {
    console.error("[api/assinatura/cancelar] Stripe:", err instanceof Error ? err.message : err);
    return Response.json({ erro: "Não foi possível falar com o sistema de pagamento. Tente de novo." }, { status: 502 });
  }

  const { error: updateError } = await db.from("subscriptions").update({ status: "cancelada" }).eq("user_id", auth.user.id);
  if (updateError) console.error("[api/assinatura/cancelar] gravar:", updateError.message);
  return Response.json({ ok: true, acessoAte: accessUntil });
}
