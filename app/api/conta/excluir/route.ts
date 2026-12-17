import { stripe, stripeConfigured } from "@/lib/stripe";
import { supabaseAdmin, supabaseAdminConfigured } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * POST /api/conta/excluir { confirmacao: "EXCLUIR" }
 * Apaga a conta de vez (LGPD): encerra a cobrança do cartão na Stripe e remove o usuário.
 * Leads, perfil, uso e assinatura saem junto (on delete cascade nas tabelas).
 * Os registros de pagamento continuam na Stripe, como a lei fiscal exige.
 */
export async function POST(request: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ erro: "Entre na sua conta." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { confirmacao?: unknown } | null;
  if (body?.confirmacao !== "EXCLUIR") return Response.json({ erro: "Digite EXCLUIR para confirmar." }, { status: 400 });
  if (!supabaseAdminConfigured()) {
    return Response.json({ erro: "Não foi possível excluir agora. Fale com a gente por e-mail." }, { status: 503 });
  }

  const db = supabaseAdmin();
  const { data: sub } = await db.from("subscriptions").select("stripe_subscription_id, status").eq("user_id", auth.user.id).maybeSingle();
  if (sub?.stripe_subscription_id && stripeConfigured()) {
    // Qualquer erro aqui para tudo, para não deixar cobrança ativa sem conta.
    try {
      const id = sub.stripe_subscription_id as string;
      const current = await stripe().subscriptions.retrieve(id).catch(() => null);
      if (current && current.status !== "canceled" && current.status !== "incomplete_expired") await stripe().subscriptions.cancel(id);
    } catch (err) {
      console.error("[api/conta/excluir] Stripe:", err instanceof Error ? err.message : err);
      return Response.json({ erro: "Não foi possível encerrar a cobrança do cartão. Tente de novo em instantes." }, { status: 502 });
    }
  }

  const { error } = await db.auth.admin.deleteUser(auth.user.id);
  if (error) {
    console.error("[api/conta/excluir]", error.message);
    return Response.json({ erro: "Não foi possível excluir agora. Tente de novo em instantes." }, { status: 502 });
  }
  await supabase.auth.signOut().catch(() => {});
  return Response.json({ ok: true });
}
