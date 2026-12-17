import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutPage } from "@/components/checkout/checkout-page";

export const metadata: Metadata = {
  title: "Assinar — Fluxen Radar",
};

/** /assinar?plano=pro&ciclo=mensal&metodo=cartao — página de pagamento dentro do app (Stripe). */
export default function AssinarPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutPage />
    </Suspense>
  );
}
