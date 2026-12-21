import Stripe from "stripe";
import { couponCents, normalizeCoupon, reserveCoupon, usedCouponOf } from "@/lib/coupons";
import { customerFor } from "@/lib/billing";
import { readUsage, type BillingCycle, type PlanId } from "@/lib/plans";
import { recurringPrice, stripe, stripeConfigured, type BillingMetadata, type SubscriptionMetadata } from "@/lib/stripe";
import { supabaseAdmin, supabaseAdminConfigured } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * GET  /api/assinatura → como a assinatura atual foi paga (para a página Planos).
 * POST /api/assinatura { plano, ciclo, metodo: "cartao" | "pix", cupom? } → { tipo, id, clientSecret, valor }
 *      Com cupom (ou se a conta já pagou com um), o preço vem da tabela coupons e a vaga é reservada no banco.
 *      Cria na Stripe a assinatura (cartão, renova sozinha) ou o pagamento Pix (avulso, 30 dias ou 1 ano).
 *      O navegador conclui o pagamento com a Stripe; o plano é liberado por /api/assinatura/confirmar
 *      e pelo webhook (app/api/webhooks/stripe), sempre conferindo na Stripe.
 */

const PAID = new Set(["essencial", "pro"]);
/** Tempo para pagar o Pix antes de o código expirar. */
const PIX_EXPIRES_SECONDS = 60 * 60;

function ready() {
  return stripeConfigured() && supabaseAdminConfigured();
}

async function currentUser() {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}

export async function GET() {
  const { user } = await currentUser();
  if (!user) return Response.json({ erro: "Entre na sua conta." }, { status: 401 });
  if (!ready()) return Response.json({ pagamento: false, metodo: null });
  const { data } = await supabaseAdmin()
    .from("subscriptions")
    .select("payment_method, status, stripe_subscription_id")
    .eq("user_id", user.id)
    .maybeSingle();
  return Response.json({
    pagamento: true,
    // Planos liberados à mão antes desta coluna existir não têm o método gravado.
    metodo: data ? (data.payment_method ?? "manual") : null,
    // Cobrança recusada ainda em aberto, mesmo que o acesso já tenha terminado.
    pendente: data?.status === "atrasada" && Boolean(data.stripe_subscription_id),
    renovaSozinho: data?.payment_method === "cartao" && data.status !== "cancelada",
  });
}

export async function POST(request: Request) {
  const { supabase, user } = await currentUser();
  if (!user) return Response.json({ erro: "Entre na sua conta para assinar." }, { status: 401 });
  if (!ready()) {
    return Response.json({ erro: "O pagamento on-line ainda não está ligado. Fale com a gente pelo WhatsApp." }, { status: 503 });
  }

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const planId = typeof body?.plano === "string" ? body.plano : "";
  const cycle: BillingCycle | null = body?.ciclo === "mensal" || body?.ciclo === "anual" ? body.ciclo : null;
  const method = body?.metodo === "cartao" || body?.metodo === "pix" ? body.metodo : null;
  if (!PAID.has(planId) || !cycle || !method) return Response.json({ erro: "Escolha um plano válido." }, { status: 400 });

  const db = supabaseAdmin();

  // Quem já tem plano pago: só renova o mesmo plano pelo Pix. A troca de plano é em /trocar.
  try {
    const usage = await readUsage(supabase);
    if (usage.planId !== "gratis" && usage.status !== "cancelada") {
      const { data: row } = await db.from("subscriptions").select("payment_method, stripe_subscription_id").eq("user_id", user.id).maybeSingle();
      // Plano de cortesia pode assinar normalmente: o pagamento substitui a cortesia.
      const courtesy = row && !row.stripe_subscription_id && row.payment_method !== "pix" && row.payment_method !== "cartao";
      const pixRenewal = row?.payment_method === "pix" && method === "pix" && usage.planId === planId;
      if (!pixRenewal && !courtesy) {
        if (row?.payment_method === "cartao" && usage.status === "ativa") {
          return Response.json(
            { erro: `Você já assina o ${usage.planName}.`, trocarEm: usage.planId === planId ? "/planos" : `/trocar?plano=${planId}&ciclo=${cycle}` },
            { status: 409 },
          );
        }
        if (row?.payment_method === "cartao") {
          return Response.json(
            { erro: "A cobrança do seu cartão não passou. Atualize o cartão para regularizar seu plano.", trocarEm: "/conta" },
            { status: 409 },
          );
        }
        if (row?.payment_method === "pix") {
          return Response.json(
            {
              erro: `Você já tem o ${usage.planName}. Na troca, o que sobrou do plano atual vira desconto.`,
              trocarEm: `/trocar?plano=${planId}&ciclo=${cycle}`,
            },
            { status: 409 },
          );
        }
        const message = `Você já tem o ${usage.planName}. Para mudar de plano, fale com a gente pelo WhatsApp.`;
        return Response.json({ erro: message, trocar: true }, { status: 409 });
      }
    }
  } catch (err) {
    console.error("[api/assinatura] uso:", err instanceof Error ? err.message : err);
    return Response.json({ erro: "Não foi possível conferir seu plano agora. Tente de novo em instantes." }, { status: 503 });
  }

  // Preço vem do banco (tabela plans), nunca do navegador.
  const { data: plan, error: planError } = await db
    .from("plans")
    .select("id, name, price_month_cents, price_year_cents, active")
    .eq("id", planId)
    .maybeSingle();
  const fullCents: number | null = plan ? (cycle === "anual" ? plan.price_year_cents : plan.price_month_cents) : null;
  if (planError || !plan || !plan.active || !fullCents) {
    if (planError) console.error("[api/assinatura] plano:", planError.message);
    return Response.json({ erro: "Este plano não está disponível agora." }, { status: 400 });
  }

  // Cupom: o digitado agora ou o que a conta já usou (o desconto continua nas renovações).
  let cents = fullCents;
  let couponCode: string | null = null;
  const typed = normalizeCoupon(body?.cupom);
  if (body?.cupom && !typed) return Response.json({ erro: "Este cupom não existe.", cupom: false }, { status: 400 });
  try {
    const code = typed ?? (await usedCouponOf(user.id));
    if (code) {
      const discounted = couponCents(await reserveCoupon(code, user.id), planId as PlanId, cycle);
      if (discounted && discounted < fullCents) {
        cents = discounted;
        couponCode = code;
      } else if (typed) {
        return Response.json({ erro: "Este cupom acabou ou não vale para este plano.", cupom: false }, { status: 409 });
      }
    }
  } catch (err) {
    console.error("[api/assinatura] cupom:", err instanceof Error ? err.message : err);
    if (typed) return Response.json({ erro: "Não foi possível conferir o cupom agora. Tente de novo." }, { status: 503 });
  }

  // Uma assinatura antiga com cobrança recusada ainda pode ser cobrada sozinha pela Stripe.
  // Se o acesso dela já terminou e a pessoa está assinando de novo, ela sai antes: nunca duas cobranças.
  try {
    const { data: old } = await db.from("subscriptions").select("stripe_subscription_id, current_period_end").eq("user_id", user.id).maybeSingle();
    if (old?.stripe_subscription_id) {
      const previous = await stripe().subscriptions.retrieve(old.stripe_subscription_id);
      if (previous.status === "past_due" || previous.status === "unpaid") await stripe().subscriptions.cancel(previous.id);
    }
  } catch (err) {
    console.error("[api/assinatura] assinatura anterior:", err instanceof Error ? err.message : err);
    return Response.json({ erro: "Não foi possível iniciar o pagamento. Tente de novo em instantes." }, { status: 502 });
  }

  const coupon = couponCode ? { coupon: couponCode } : {};
  const description = `Fluxen Radar: plano ${plan.name} (${cycle})`;

  try {
    const customer = await customerFor(user.id, user.email);

    if (method === "pix") {
      const metadata: BillingMetadata = {
        user_id: user.id,
        plan_id: planId as PlanId,
        cycle,
        price_cents: String(cents),
        kind: "pix",
        ...coupon,
      };
      const intent = await stripe().paymentIntents.create({
        amount: cents,
        currency: "brl",
        customer,
        description: `${description}, ${cycle === "anual" ? "1 ano" : "30 dias"} via Pix`,
        allowed_payment_method_types: ["pix"],
        payment_method_options: { pix: { expires_after_seconds: PIX_EXPIRES_SECONDS } },
        metadata,
      });
      return Response.json({ tipo: "pix", id: intent.id, clientSecret: intent.client_secret, valor: cents });
    }

    // Cartão: reaproveita uma assinatura incompleta do mesmo preço (o mesmo pedido aberto de novo);
    // as de outro plano são canceladas para não ficarem cobranças soltas.
    const price = await recurringPrice(planId as PlanId, plan.name, cycle, cents);
    const pending = await stripe().subscriptions.list({
      customer,
      status: "incomplete",
      limit: 10,
      expand: ["data.latest_invoice.confirmation_secret"],
    });
    for (const sub of pending.data) {
      const samePrice = sub.items.data[0]?.price.id === price && (sub.metadata.coupon ?? "") === (couponCode ?? "");
      const invoice = sub.latest_invoice as Stripe.Invoice | null;
      const secret = invoice?.confirmation_secret?.client_secret;
      if (samePrice && secret) return Response.json({ tipo: "cartao", id: sub.id, clientSecret: secret, valor: cents });
      await stripe().subscriptions.cancel(sub.id).catch(() => {});
    }

    // O plano e o valor ficam no preço, não aqui (ver planFromPrice em lib/stripe.ts).
    const metadata: SubscriptionMetadata = { user_id: user.id, kind: "cartao", ...coupon };
    const subscription = await stripe().subscriptions.create({
      customer,
      items: [{ price }],
      description,
      payment_behavior: "default_incomplete",
      payment_settings: { save_default_payment_method: "on_subscription", payment_method_types: ["card"] },
      metadata,
      expand: ["latest_invoice.confirmation_secret"],
    });
    const invoice = subscription.latest_invoice as Stripe.Invoice | null;
    const secret = invoice?.confirmation_secret?.client_secret;
    if (!secret) throw new Error("assinatura sem confirmation_secret");
    return Response.json({ tipo: "cartao", id: subscription.id, clientSecret: secret, valor: cents });
  } catch (err) {
    if (err instanceof Stripe.errors.StripeError) {
      console.error("[api/assinatura] Stripe:", err.type, err.code, err.message);
      if (err.type === "StripeAuthenticationError") {
        return Response.json({ erro: "Pagamento mal configurado. Avise o suporte." }, { status: 503 });
      }
      if (err.code === "payment_method_unactivated" || /pix/i.test(err.message)) {
        return Response.json({ erro: "O Pix ainda não está ativo na conta de pagamentos. Use o cartão ou fale com a gente." }, { status: 503 });
      }
    } else {
      console.error("[api/assinatura]", err instanceof Error ? err.message : err);
    }
    return Response.json({ erro: "Não foi possível iniciar o pagamento. Tente de novo em instantes." }, { status: 502 });
  }
}
