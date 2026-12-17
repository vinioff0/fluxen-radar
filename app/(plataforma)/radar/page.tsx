import type { Metadata } from "next";
import { RadarWorkspace } from "@/components/radar/radar-workspace";

export const metadata: Metadata = {
  title: "Radar — Fluxen Radar",
};

export default function RadarPage() {
  return <RadarWorkspace />;
}
