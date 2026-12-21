import type Stripe from "stripe";
import { applyPaidInvoice, applyPaidPix, markPastDue, revokeForCharge, syncSubscription } from "@/lib/billing";
import { stripe, stripeConfigured } from "@/lib/stripe";
import { supabaseAdmin, supabaseAdminConfigured } from "@/lib/supabase/admin";

/**
 * POST /api/webhooks/stripe: notificações da Stripe.
 *
 * Configuração (painel da Stripe → Desenvolvedores → Webhooks → Adicionar destino):
 *   URL: https://<seu-dominio>/api/webhooks/stripe
 *   Eventos: invoice.paid, invoice.payment_failed, customer.subscription.updated,
 *            customer.subscription.deleted, payment_intent.succeeded, charge.refunded, charge.dispute.created
 *   Copie o "Segredo de assinatura" (whsec_...) para STRIPE_WEBHOOK_SECRET.
 * No computador, para testar: stripe listen --forward-to localhost:3000/api/webhooks/stripe
 *
 * A assinatura do cabeçalho "stripe-signature" é conferida com o corpo cru da requisição.
 */

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripeConfigured() || !supabaseAdminConfigured() || !secret) {
    return Response.json({ erro: "Cobrança não configurada." }, { status: 503 });
  }

  const raw = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, request.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return Response.json({ erro: "Assinatura inválida." }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { data: seen } = await db.from("billing_events").select("id").eq("id", event.id).maybeSingle();
  if (seen) return Response.json({ received: true, repetido: true });

  let result = "ignorado";
  try {
    switch (event.type) {
      case "invoice.paid":
        result = await applyPaidInvoice(event.data.object);
        break;
      case "invoice.payment_failed":
        result = await markPastDue(event.data.object);
        break;
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        result = await syncSubscription(event.data.object.id);
        break;
      case "payment_intent.succeeded":
        result = await applyPaidPix(event.data.object);
        break;
      case "charge.refunded":
        result = await revokeForCharge(event.data.object);
        break;
      case "charge.dispute.created": {
        const ref = event.data.object.charge;
        const charge = typeof ref === "string" ? await stripe().charges.retrieve(ref) : ref;
        result = await revokeForCharge({ ...charge, disputed: true });
        break;
      }
    }
  } catch (err) {
    console.error("[webhook stripe]", event.type, event.id, err instanceof Error ? err.message : err);
    return Response.json({ erro: "Falha ao processar. A Stripe vai tentar de novo." }, { status: 500 });
  }

  const { error } = await db.from("billing_events").insert({ id: event.id, event: event.type, resource_id: null });
  if (error && error.code !== "23505") console.error("[webhook stripe] registrar evento:", error.message);
  return Response.json({ received: true, resultado: result });
}
