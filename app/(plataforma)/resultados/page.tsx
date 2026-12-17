import type { Metadata } from "next";
import { ResultsView } from "@/components/results/results-view";

export const metadata: Metadata = {
  title: "Resultados — Fluxen Radar",
};

export default function ResultadosPage() {
  return <ResultsView />;
}
