"use client";

import { clearCoupon } from "@/components/plans/coupon";
import { checkoutTarget } from "@/lib/checkout";
import type { BillingCycle, PlanInfo } from "@/lib/plans";

export type Method = "cartao" | "pix";
export type Paid = { tipo: Method; id: string };
export type StartError = { message: string; trocar?: boolean };

/** Cria o pagamento no servidor. O preço vem do banco; daqui só vão plano, ciclo e forma de pagamento. */
export async function startPayment(plan: PlanInfo, cycle: BillingCycle, method: Method, coupon?: string | null) {
  const res = await fetch("/api/assinatura", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plano: plan.id, ciclo: cycle, metodo: method, ...(coupon ? { cupom: coupon } : {}) }),
  });
  const data = (await res.json().catch(() => ({}))) as { id?: string; clientSecret?: string; erro?: string; trocar?: boolean; cupom?: boolean };
  // Cupom recusado (acabou as vagas): tira o desconto da tela para o preço mostrado voltar ao cheio.
  if (data.cupom === false) clearCoupon();
  if (!res.ok || !data.id || !data.clientSecret) {
    const err: StartError = { message: data.erro ?? "Não foi possível iniciar o pagamento. Tente de novo.", trocar: data.trocar };
    throw err;
  }
  return { id: data.id, clientSecret: data.clientSecret };
}

/** Pergunta ao servidor (que confere na Stripe) se o pagamento já caiu. */
export async function confirmPaid(paid: Paid): Promise<"pago" | "pendente" | "falhou"> {
  const res = await fetch("/api/assinatura/confirmar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(paid),
  });
  const data = (await res.json().catch(() => ({}))) as { status?: "pago" | "pendente" | "falhou" };
  return res.ok && data.status ? data.status : "pendente";
}

/** Mensagem de erro com o caminho do WhatsApp quando o caso é trocar de plano. */
export function ErrorNote({ error, plan, cycle, email }: { error: StartError; plan: PlanInfo; cycle: BillingCycle; email?: string | null }) {
  return (
    <p role="alert" className="mt-4 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-[14px] leading-relaxed text-danger">
      {error.message}{" "}
      {error.trocar && (
        <a href={checkoutTarget(plan, cycle, email).href} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
          Falar no WhatsApp
        </a>
      )}
    </p>
  );
}
