import type { Segment } from "./data";
import { IconCalc, IconCup, IconFood, IconGym, IconHealth, IconPaw, IconScissors, IconWrench } from "./icons";

const MAP: Record<Segment, typeof IconFood> = {
  Restaurantes: IconFood,
  Cafeterias: IconCup,
  Clínicas: IconHealth,
  Academias: IconGym,
  "Salões de beleza": IconScissors,
  "Pet shops": IconPaw,
  Oficinas: IconWrench,
  Contabilidade: IconCalc,
};

export function SegmentIcon({ segment, size = 18, className }: { segment: Segment; size?: number; className?: string }) {
  const Icon = MAP[segment];
  return <Icon size={size} className={className} />;
}
