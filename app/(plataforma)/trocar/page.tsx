import type { Metadata } from "next";
import { Suspense } from "react";
import { ChangePlanPage } from "@/components/checkout/change-plan-page";

export const metadata: Metadata = {
  title: "Trocar de plano — Fluxen Radar",
};

/** /trocar?plano=pro&ciclo=mensal — troca de plano de quem já paga no cartão. */
export default function TrocarPage() {
  return (
    <Suspense fallback={null}>
      <ChangePlanPage />
    </Suspense>
  );
}
