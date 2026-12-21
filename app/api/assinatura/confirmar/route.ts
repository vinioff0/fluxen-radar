import type Stripe from "stripe";
import { applyPaidInvoice, applyPaidPix } from "@/lib/billing";
import { readMetadata, readSubscriptionMetadata, stripe, stripeConfigured } from "@/lib/stripe";
import { supabaseAdminConfigured } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * POST /api/assinatura/confirmar { tipo: "cartao" | "pix", id } → { status: "pago" | "pendente" | "falhou" }
 * Chamado pela página de pagamento: confere na Stripe se o pagamento desta conta foi aprovado e,
 * se foi, libera o plano na hora (o webhook faz o mesmo; rodar duas vezes não soma nada a mais).
 * No Pix, a página chama a cada poucos segundos enquanto o QR Code está aberto.
 */
export async function POST(request: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ erro: "Entre na sua conta." }, { status: 401 });
  if (!stripeConfigured() || !supabaseAdminConfigured()) return Response.json({ erro: "Pagamento não configurado." }, { status: 503 });

  const body = (await request.json().catch(() => null)) as { tipo?: unknown; id?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  try {
    if (body?.tipo === "pix" && id.startsWith("pi_")) {
      const intent = await stripe().paymentIntents.retrieve(id);
      if (readMetadata(intent.metadata)?.user_id !== auth.user.id) return Response.json({ erro: "Pagamento não encontrado." }, { status: 404 });
      if (intent.status === "succeeded") {
        await applyPaidPix(intent);
        return Response.json({ status: "pago" });
      }
      if (intent.status === "canceled" || (intent.status === "requires_payment_method" && intent.last_payment_error)) {
        return Response.json({ status: "falhou" });
      }
      return Response.json({ status: "pendente" });
    }

    if (body?.tipo === "cartao" && id.startsWith("sub_")) {
      const subscription = await stripe().subscriptions.retrieve(id, { expand: ["latest_invoice"] });
      if (readSubscriptionMetadata(subscription.metadata)?.user_id !== auth.user.id) {
        return Response.json({ erro: "Assinatura não encontrada." }, { status: 404 });
      }
      const invoice = subscription.latest_invoice as Stripe.Invoice | null;
      // Com uma troca ainda esperando o pagamento (pending_update), o plano novo não vale.
      if (invoice?.status === "paid" && !subscription.pending_update) {
        await applyPaidInvoice(invoice);
        return Response.json({ status: "pago" });
      }
      if (subscription.status === "incomplete_expired" || subscription.status === "canceled") return Response.json({ status: "falhou" });
      return Response.json({ status: "pendente" });
    }
  } catch (err) {
    console.error("[api/assinatura/confirmar]", err instanceof Error ? err.message : err);
    return Response.json({ erro: "Não foi possível conferir o pagamento agora." }, { status: 502 });
  }
  return Response.json({ erro: "Pagamento inválido." }, { status: 400 });
}
