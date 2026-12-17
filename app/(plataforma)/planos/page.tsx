import type { Metadata } from "next";
import { PlansView } from "@/components/plans/plans-view";

export const metadata: Metadata = {
  title: "Planos — Fluxen Radar",
};

export default function PlanosPage() {
  return <PlansView />;
}
