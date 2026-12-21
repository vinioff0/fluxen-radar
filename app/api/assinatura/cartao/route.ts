import { cardUpdateUrl, retryOverdue } from "@/lib/card-portal";
import { cardSubscription } from "@/lib/plan-change";
import { stripeConfigured } from "@/lib/stripe";
import { supabaseAdminConfigured } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * POST /api/assinatura/cartao { acao }
 *   atualizar → { url } da página da Stripe que troca o cartão
 *   cobrar    → na volta dessa página: se havia cobrança pendente, tenta de novo no cartão novo
 * O usuário vem do login e a assinatura vem do banco. O endereço de volta é montado aqui:
 * sempre este mesmo site, nunca algo enviado pelo navegador.
 */
export async function POST(request: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ erro: "Entre na sua conta." }, { status: 401 });
  if (!stripeConfigured() || !supabaseAdminConfigured()) {
    return Response.json({ erro: "O pagamento on-line ainda não está ligado." }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as { acao?: unknown } | null;
  if (body?.acao !== "atualizar" && body?.acao !== "cobrar") return Response.json({ erro: "Pedido inválido." }, { status: 400 });

  try {
    const s = await cardSubscription(auth.user.id);
    if (!s) return Response.json({ erro: "Você não tem uma assinatura no cartão." }, { status: 404 });
    if (body.acao === "cobrar") return Response.json(await retryOverdue(s));
    return Response.json({ url: await cardUpdateUrl(s, new URL(request.url).origin) });
  } catch (err) {
    console.error("[api/assinatura/cartao]", err instanceof Error ? err.message : err);
    return Response.json({ erro: "Não foi possível falar com o sistema de pagamento. Tente de novo em instantes." }, { status: 502 });
  }
}
