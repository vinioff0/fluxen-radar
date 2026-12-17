import type Stripe from "stripe";
import { readMetadata, stripe, stripeConfigured } from "@/lib/stripe";
import { supabaseAdmin, supabaseAdminConfigured } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * GET /api/conta/pagamentos → { pagamentos: [{ id, data, descricao, valor, metodo, recibo }] }
 * Histórico de pagamentos aprovados desta conta, lido direto da Stripe (cartão e Pix).
 */
export async function GET() {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ erro: "Entre na sua conta." }, { status: 401 });
  const headers = { "Cache-Control": "no-store" };
  if (!stripeConfigured() || !supabaseAdminConfigured()) return Response.json({ pagamentos: [] }, { headers });

  const { data: row } = await supabaseAdmin()
    .from("billing_customers")
    .select("stripe_customer_id")
    .eq("user_id", auth.user.id)
    .maybeSingle();
  const customer = row?.stripe_customer_id as string | undefined;
  if (!customer) return Response.json({ pagamentos: [] }, { headers });

  try {
    const [invoices, intents] = await Promise.all([
      stripe().invoices.list({ customer, status: "paid", limit: 24 }),
      stripe().paymentIntents.list({ customer, limit: 24, expand: ["data.latest_charge"] }),
    ]);
    const card = invoices.data
      .filter((i) => i.amount_paid > 0)
      .map((i) => ({
        id: i.id,
        data: new Date((i.status_transitions.paid_at ?? i.created) * 1000).toISOString(),
        descricao: i.lines.data[0]?.description ?? "Assinatura Fluxen Radar",
        valor: i.amount_paid,
        metodo: "cartao" as const,
        recibo: i.hosted_invoice_url ?? null,
      }));
    const pix = intents.data
      .filter((p) => p.status === "succeeded" && readMetadata(p.metadata)?.kind === "pix")
      .map((p) => ({
        id: p.id,
        data: new Date(p.created * 1000).toISOString(),
        descricao: p.description ?? "Pix Fluxen Radar",
        valor: p.amount_received,
        metodo: "pix" as const,
        recibo: (p.latest_charge as Stripe.Charge | null)?.receipt_url ?? null,
      }));
    const pagamentos = [...card, ...pix].sort((a, b) => b.data.localeCompare(a.data));
    return Response.json({ pagamentos }, { headers });
  } catch (err) {
    console.error("[api/conta/pagamentos]", err instanceof Error ? err.message : err);
    return Response.json({ erro: "Não foi possível carregar seus pagamentos agora." }, { status: 502, headers });
  }
}
