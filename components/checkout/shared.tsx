"use client";

import Link from "next/link";
import { refreshUsage } from "@/components/radar/usage-store";
import { clearCoupon } from "@/components/plans/coupon";
import { checkoutTarget } from "@/lib/checkout";
import type { BillingCycle, PlanInfo } from "@/lib/plans";

export type Method = "cartao" | "pix";
export type Paid = { tipo: Method; id: string };
export type StartError = { message: string; trocar?: boolean; trocarEm?: string };

/** Cria o pagamento no servidor. O preço vem do banco; daqui só vão plano, ciclo e forma de pagamento. */
export async function startPayment(plan: PlanInfo, cycle: BillingCycle, method: Method, coupon?: string | null) {
  const res = await fetch("/api/assinatura", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plano: plan.id, ciclo: cycle, metodo: method, ...(coupon ? { cupom: coupon } : {}) }),
  });
  const data = (await res.json().catch(() => ({}))) as { id?: string; clientSecret?: string; erro?: string; trocar?: boolean; trocarEm?: string; cupom?: boolean };
  // Cupom recusado (acabou as vagas): tira o desconto da tela para o preço mostrado voltar ao cheio.
  if (data.cupom === false) clearCoupon();
  if (!res.ok || !data.id || !data.clientSecret) {
    const err: StartError = { message: data.erro ?? "Não foi possível iniciar o pagamento. Tente de novo.", trocar: data.trocar, trocarEm: data.trocarEm };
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

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Confere algumas vezes (o banco pode levar uns segundos) e atualiza o medidor de uso. */
export async function pollPaid(paid: Paid) {
  let status: "pago" | "pendente" | "falhou" = "pendente";
  for (let i = 0; i < 6 && status === "pendente"; i++) {
    if (i > 0) await wait(2000);
    status = await confirmPaid(paid).catch(() => "pendente" as const);
  }
  refreshUsage();
  return status === "pago";
}

export type ChangeFailure = { message: string; code: string };

/**
 * Troca de plano (/api/assinatura/trocar). Erro sem resposta clara do servidor vira "incerta":
 * não dá para afirmar que nada foi cobrado.
 */
export async function callChange<T>(body: Record<string, unknown>): Promise<T> {
  const failure = (code = "incerta", message = "Sem resposta agora. Confira sua internet e tente de novo."): ChangeFailure => ({ message, code });
  const res = await fetch("/api/assinatura/trocar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  const data = (await res?.json().catch(() => null)) as (T & { erro?: string; codigo?: string }) | null | undefined;
  if (!res || !data) throw failure();
  if (!res.ok) throw failure(data.codigo ?? "indisponivel", data.erro);
  return data;
}

/** Mensagem de erro com o próximo passo: a troca de plano, atualizar o cartão ou, se nada disso servir, o WhatsApp. */
export function ErrorNote({ error, plan, cycle, email }: { error: StartError; plan: PlanInfo; cycle: BillingCycle; email?: string | null }) {
  return (
    <p role="alert" className="mt-4 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-[14px] leading-relaxed text-danger">
      {error.message}{" "}
      {error.trocarEm && (
        <Link href={error.trocarEm} className="font-semibold underline underline-offset-2">
          {error.trocarEm === "/conta" ? "Atualizar cartão" : "Ver quanto fica a troca"}
        </Link>
      )}
      {error.trocar && (
        <a href={checkoutTarget(plan, cycle, email, "trocar").href} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
          Falar no WhatsApp
        </a>
      )}
    </p>
  );
}
