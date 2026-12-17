import type Stripe from "stripe";
import { markCouponUsed } from "./coupons";
import { supabaseAdmin } from "./supabase/admin";
import { readMetadata, stripe } from "./stripe";

/**
 * Liberar e encerrar planos a partir da Stripe. SÓ PARA O SERVIDOR.
 * Usado pelo webhook e pela confirmação logo depois do pagamento (/api/assinatura/confirmar),
 * para o plano aparecer na hora mesmo antes do webhook chegar. Tudo aqui pode rodar mais de uma vez.
 */

/** Folga depois do fim do período, para a renovação do cartão não cortar o acesso no dia. */
const GRACE_DAYS = 3;

type Result = "plano liberado" | "ignorado" | "já processado" | "atrasada" | "cancelada" | "acesso encerrado";

function addGrace(date: Date) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + GRACE_DAYS);
  return d;
}

async function currentRow(userId: string) {
  const { data, error } = await supabaseAdmin()
    .from("subscriptions")
    .select("plan_id, status, current_period_start, current_period_end, stripe_subscription_id, payment_method")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as {
    plan_id: string;
    status: string;
    current_period_start: string;
    current_period_end: string;
    stripe_subscription_id: string | null;
    payment_method: string | null;
  } | null;
}

/** Fatura paga de uma assinatura no cartão: libera o plano até o fim do período da fatura. */
export async function applyPaidInvoice(invoice: Stripe.Invoice): Promise<Result> {
  if (invoice.status !== "paid") return "ignorado";
  const ref = invoice.parent?.subscription_details?.subscription;
  const subscriptionId = typeof ref === "string" ? ref : ref?.id;
  if (!subscriptionId) return "ignorado";
  const subscription = await stripe().subscriptions.retrieve(subscriptionId);
  const meta = readMetadata(subscription.metadata);
  if (!meta || meta.kind !== "cartao") return "ignorado";

  const lines = invoice.lines.data;
  const periodEnd = new Date(Math.max(...lines.map((l) => l.period.end)) * 1000);
  const periodStart = new Date(Math.min(...lines.map((l) => l.period.start)) * 1000);
  let end = addGrace(periodEnd);
  const current = await currentRow(meta.user_id);
  const currentEnd = current ? new Date(current.current_period_end) : null;
  // Nunca encurta um período que ainda vale (notificação repetida ou fora de ordem).
  if (currentEnd && currentEnd > new Date() && currentEnd > end) end = currentEnd;

  const { error } = await supabaseAdmin().from("subscriptions").upsert(
    {
      user_id: meta.user_id,
      plan_id: meta.plan_id,
      status: subscription.cancel_at_period_end ? "cancelada" : "ativa",
      billing_cycle: meta.cycle,
      price_cents: Number(meta.price_cents),
      current_period_start: periodStart.toISOString(),
      current_period_end: end.toISOString(),
      stripe_subscription_id: subscription.id,
      payment_method: "cartao",
    },
    { onConflict: "user_id" },
  );
  if (error) throw new Error(error.message);
  if (meta.coupon) await markCouponUsed(meta.coupon, meta.user_id, subscription.id);
  return "plano liberado";
}

/** Pix pago: soma 30 dias (ou 1 ano) ao que ainda faltar do plano. Cada Pix só conta uma vez. */
export async function applyPaidPix(intent: Stripe.PaymentIntent): Promise<Result> {
  if (intent.status !== "succeeded") return "ignorado";
  const meta = readMetadata(intent.metadata);
  if (!meta || meta.kind !== "pix") return "ignorado";

  const db = supabaseAdmin();
  const marker = `pix:${intent.id}`;
  const { error: markError } = await db.from("billing_events").insert({ id: marker, event: "pix.aplicado", resource_id: intent.id });
  if (markError) {
    if (markError.code === "23505") return "já processado";
    throw new Error(markError.message);
  }

  try {
    const now = new Date();
    const current = await currentRow(meta.user_id);
    const currentEnd = current ? new Date(current.current_period_end) : null;
    const start = currentEnd && currentEnd > now && current?.plan_id === meta.plan_id ? currentEnd : now;
    const end = new Date(start);
    if (meta.cycle === "anual") end.setUTCFullYear(end.getUTCFullYear() + 1);
    else end.setUTCDate(end.getUTCDate() + 30);

    const { error } = await db.from("subscriptions").upsert(
      {
        user_id: meta.user_id,
        plan_id: meta.plan_id,
        status: "ativa",
        billing_cycle: meta.cycle,
        price_cents: Number(meta.price_cents),
        current_period_start: start === now ? now.toISOString() : current!.current_period_start,
        current_period_end: end.toISOString(),
        stripe_subscription_id: null,
        payment_method: "pix",
      },
      { onConflict: "user_id" },
    );
    if (error) throw new Error(error.message);
    if (meta.coupon) await markCouponUsed(meta.coupon, meta.user_id, intent.id);
    return "plano liberado";
  } catch (err) {
    // Desfaz a marca para a próxima tentativa (webhook repetido) conseguir aplicar.
    await db.from("billing_events").delete().eq("id", marker);
    throw err;
  }
}

/** Cobrança do cartão falhou: mostra o aviso; o acesso continua até o fim do período + folga. */
export async function markPastDue(invoice: Stripe.Invoice): Promise<Result> {
  const ref = invoice.parent?.subscription_details?.subscription;
  const subscriptionId = typeof ref === "string" ? ref : ref?.id;
  if (!subscriptionId) return "ignorado";
  const { error } = await supabaseAdmin()
    .from("subscriptions")
    .update({ status: "atrasada" })
    .eq("stripe_subscription_id", subscriptionId)
    .eq("status", "ativa");
  if (error) throw new Error(error.message);
  return "atrasada";
}

/** Assinatura mudou: cancelada para o fim do período, ou reativada. */
export async function syncSubscription(subscription: Stripe.Subscription): Promise<Result> {
  const db = supabaseAdmin();
  if (subscription.status === "canceled") {
    // Encerrada de vez (fim do período, falha de cobrança ou cancelada pelo painel): acesso só até agora.
    const now = new Date().toISOString();
    const { error } = await db.from("subscriptions").update({ status: "cancelada" }).eq("stripe_subscription_id", subscription.id);
    if (error) throw new Error(error.message);
    await db
      .from("subscriptions")
      .update({ current_period_end: now })
      .eq("stripe_subscription_id", subscription.id)
      .gt("current_period_end", now);
    return "cancelada";
  }
  const status = subscription.cancel_at_period_end ? "cancelada" : subscription.status === "past_due" ? "atrasada" : "ativa";
  if (subscription.status !== "active" && subscription.status !== "past_due") return "ignorado";
  const { error } = await db.from("subscriptions").update({ status }).eq("stripe_subscription_id", subscription.id);
  if (error) throw new Error(error.message);
  return status === "cancelada" ? "cancelada" : "ignorado";
}

/** Reembolso total ou contestação: encerra o acesso na hora. */
export async function revokeForCharge(charge: Stripe.Charge): Promise<Result> {
  const fullRefund = charge.refunded || (charge.amount_refunded > 0 && charge.amount_refunded >= charge.amount);
  const customerId = typeof charge.customer === "string" ? charge.customer : charge.customer?.id;
  if (!customerId) return "ignorado";
  const db = supabaseAdmin();
  const { data: owner } = await db.from("billing_customers").select("user_id").eq("stripe_customer_id", customerId).maybeSingle();
  if (!owner) return "ignorado";
  if (!fullRefund && !charge.disputed) return "ignorado";
  const { error } = await db
    .from("subscriptions")
    .update({ status: "cancelada", current_period_end: new Date().toISOString() })
    .eq("user_id", owner.user_id);
  if (error) throw new Error(error.message);
  return "acesso encerrado";
}
