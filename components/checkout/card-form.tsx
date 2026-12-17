"use client";

import { useState, type FormEvent } from "react";
import { PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import type { BillingCycle, PlanInfo } from "@/lib/plans";
import { ErrorNote, startPayment, type Paid, type StartError } from "./shared";

/**
 * Cartão: o formulário aparece antes de existir cobrança. Ao clicar, o servidor cria a assinatura
 * e a Stripe confirma o primeiro pagamento (com 3D Secure, se o banco pedir).
 */
export function CardForm({
  plan,
  cycle,
  label,
  email,
  coupon,
  onPaid,
}: {
  plan: PlanInfo;
  cycle: BillingCycle;
  label: string;
  email?: string | null;
  coupon?: string | null;
  onPaid: (paid: Paid) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StartError | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { error: fieldError } = await elements.submit();
      if (fieldError) throw { message: fieldError.message ?? "Confira os dados do cartão." } satisfies StartError;

      const { id, clientSecret } = await startPayment(plan, cycle, "cartao", coupon);
      const back = new URL("/assinar", window.location.origin);
      back.search = new URLSearchParams({ plano: plan.id, ciclo: cycle, tipo: "cartao", id }).toString();
      const result = await stripe.confirmPayment({
        elements,
        clientSecret,
        confirmParams: { return_url: back.toString() },
        redirect: "if_required",
      });
      if (result.error) {
        throw {
          message:
            result.error.type === "card_error" || result.error.type === "validation_error"
              ? (result.error.message ?? "O cartão foi recusado.")
              : "Não foi possível concluir o pagamento. Tente de novo.",
        } satisfies StartError;
      }
      onPaid({ tipo: "cartao", id });
    } catch (err) {
      setError(err && typeof err === "object" && "message" in err ? (err as StartError) : { message: "Não foi possível concluir o pagamento." });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className={ready ? "" : "min-h-[180px] animate-pulse rounded-xl bg-paper motion-reduce:animate-none"}>
        <PaymentElement
          onReady={() => setReady(true)}
          options={{
            layout: "tabs",
            defaultValues: { billingDetails: { email: email ?? undefined } },
            terms: { card: "never" },
          }}
        />
      </div>

      {error && <ErrorNote error={error} plan={plan} cycle={cycle} email={email} />}

      <button
        type="submit"
        disabled={!stripe || !ready || busy}
        className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-xl bg-blue text-[15.5px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_24px_-12px_rgba(31,91,255,0.9)] transition-[background-color,transform] hover:bg-blue-strong active:scale-[0.99] disabled:opacity-60"
      >
        {busy ? "Processando…" : label}
      </button>
      <p className="mt-3 text-center text-[12.5px] leading-relaxed text-muted">
        Ao assinar, você concorda com os{" "}
        <a href="/termos" target="_blank" className="underline underline-offset-2 hover:text-ink">
          Termos de uso
        </a>{" "}
        e autoriza a cobrança recorrente neste cartão até cancelar.
      </p>
    </form>
  );
}
