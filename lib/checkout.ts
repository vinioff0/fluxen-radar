import type { BillingCycle, PlanInfo } from "./plans";
import { whatsappLink } from "./whatsapp";

/**
 * WhatsApp de vendas: caminho para assinar quando a Stripe não está configurada
 * e para quem já assina e quer trocar de plano. O pagamento on-line fica em /assinar (components/checkout)
 * com as rotas app/api/assinatura e app/api/webhooks/stripe.
 */

/** Número de vendas, só dígitos com DDI e DDD (ex.: 5548999990000). Defina NEXT_PUBLIC_WHATSAPP_VENDAS no .env.local. */
export const SALES_WHATSAPP = (process.env.NEXT_PUBLIC_WHATSAPP_VENDAS ?? "").replace(/\D/g, "");

export type CheckoutTarget = { kind: "whatsapp" | "checkout"; href: string };

export function checkoutTarget(plan: PlanInfo, cycle: BillingCycle, email?: string | null): CheckoutTarget {
  const lines = [`Quero assinar o plano ${plan.name} (${cycle}) do Fluxen Radar.`];
  if (email) lines.push(`Meu e-mail de acesso: ${email}`);
  // Sem número configurado, o WhatsApp abre para a pessoa escolher o contato (wa.me sem número).
  return { kind: "whatsapp", href: SALES_WHATSAPP ? whatsappLink(SALES_WHATSAPP, lines.join("\n")) : `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}` };
}
