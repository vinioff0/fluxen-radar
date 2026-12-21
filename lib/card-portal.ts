import type Stripe from "stripe";
import { applyPaidInvoice, syncSubscription } from "./billing";
import { stripe } from "./stripe";

/**
 * Cartão da assinatura: trocar (na página da Stripe) e cobrar de novo o que ficou pendente.
 * SÓ PARA O SERVIDOR. O número do cartão nunca passa pelo Radar.
 */

const idOf = (ref: string | { id: string } | null | undefined) => (typeof ref === "string" ? ref : (ref?.id ?? null));

/**
 * Deixa o cartão no cliente, e não na assinatura. A página da Stripe troca o cartão padrão do cliente:
 * se a assinatura (ou uma mudança agendada) tivesse um cartão próprio, o antigo continuaria sendo cobrado.
 */
export async function moveCardToCustomer(s: Stripe.Subscription) {
  const card = idOf(s.default_payment_method);
  if (!card) return;
  await stripe().customers.update(idOf(s.customer)!, { invoice_settings: { default_payment_method: card } });
  await stripe().subscriptions.update(s.id, { default_payment_method: "" });
}

const CARD_ONLY = "Fluxen Radar: só cartão";

/**
 * Formas de pagamento aceitas na página da Stripe: só cartão. Pix não renova sozinho; se a pessoa
 * escolhesse Pix ali, a assinatura deixaria de ser cobrada.
 */
async function cardOnlyMethods() {
  const { data } = await stripe().paymentMethodConfigurations.list({ limit: 100 });
  let config = data.find((c) => c.name === CARD_ONLY && c.active);
  if (!config) config = await stripe().paymentMethodConfigurations.create({ name: CARD_ONLY, card: { display_preference: { preference: "on" } } });
  // Desliga qualquer outra forma que a conta tenha ligada (Pix, boleto...), inclusive as ligadas depois.
  const others: Record<string, { display_preference: { preference: "off" } }> = {};
  for (const [key, value] of Object.entries(config)) {
    const method = value as { available?: boolean } | null;
    if (key !== "card" && method && typeof method === "object" && method.available === true) {
      others[key] = { display_preference: { preference: "off" } };
    }
  }
  if (Object.keys(others).length) await stripe().paymentMethodConfigurations.update(config.id, others);
  return config.id;
}

/** Configuração da página da Stripe só do Radar: permite trocar o cartão e ver faturas, nada mais. */
async function portalConfiguration() {
  const methods = await cardOnlyMethods();
  const { data } = await stripe().billingPortal.configurations.list({ active: true, limit: 100 });
  const found = data.find((c) => c.metadata?.app === "fluxen-radar");
  if (found) {
    if (found.features.payment_method_update.payment_method_configuration !== methods) {
      await stripe().billingPortal.configurations.update(found.id, {
        features: { payment_method_update: { enabled: true, payment_method_configuration: methods } },
      });
    }
    return found.id;
  }
  const created = await stripe().billingPortal.configurations.create({
    metadata: { app: "fluxen-radar" },
    features: {
      payment_method_update: { enabled: true, payment_method_configuration: methods },
      invoice_history: { enabled: true },
      customer_update: { enabled: false },
      subscription_cancel: { enabled: false },
      subscription_update: { enabled: false },
    },
  });
  return created.id;
}

/** Endereço da página da Stripe para trocar o cartão. Ao terminar, volta para Conta com ?cartao=ok. */
export async function cardUpdateUrl(s: Stripe.Subscription, origin: string) {
  const configuration = await portalConfiguration();
  await moveCardToCustomer(s);
  const session = await stripe().billingPortal.sessions.create({
    customer: idOf(s.customer)!,
    configuration,
    locale: "pt-BR",
    return_url: `${origin}/conta`,
    flow_data: {
      type: "payment_method_update",
      after_completion: { type: "redirect", redirect: { return_url: `${origin}/conta?cartao=ok` } },
    },
  });
  return session.url;
}

export type RetryResult = { situacao: "em_dia" | "pago" } | { situacao: "recusado"; fatura: string | null };

/** Com a assinatura atrasada, tenta a cobrança de novo no cartão atual. Em dia, não cobra nada. */
export async function retryOverdue(s: Stripe.Subscription): Promise<RetryResult> {
  if (s.status !== "past_due" && s.status !== "unpaid") return { situacao: "em_dia" };
  const id = idOf(s.latest_invoice)!;
  let invoice = await stripe().invoices.retrieve(id);
  if (invoice.status === "open") {
    await stripe()
      .invoices.pay(id)
      .catch((err: unknown) => console.error("[cartão] cobrar de novo:", err instanceof Error ? err.message : err));
    // Vale o que está na Stripe, não a resposta do pedido.
    invoice = await stripe().invoices.retrieve(id);
  }
  if (invoice.status !== "paid") return { situacao: "recusado", fatura: invoice.hosted_invoice_url ?? null };
  await applyPaidInvoice(invoice);
  return { situacao: "pago" };
}

/** Desfaz o cancelamento: a assinatura volta a renovar no cartão. Nada é cobrado agora. */
export async function keepSubscription(s: Stripe.Subscription) {
  if (s.cancel_at_period_end) await stripe().subscriptions.update(s.id, { cancel_at_period_end: false });
  else if (s.cancel_at !== null) await stripe().subscriptions.update(s.id, { cancel_at: "" });
  await syncSubscription(s.id);
}
