import type { Metadata } from "next";
import { LeadsView } from "@/components/radar/leads-view";

export const metadata: Metadata = {
  title: "Leads salvos — Fluxen Radar",
};

export default function LeadsPage() {
  return <LeadsView />;
}
