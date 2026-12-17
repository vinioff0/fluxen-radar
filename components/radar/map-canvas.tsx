"use client";

import { memo, useMemo, useState } from "react";
import type { CityInfo, Company } from "./data";
import { IconMinus, IconPlus, IconTarget } from "./icons";
import { SegmentIcon } from "./segment-icon";
import { cx } from "./ui";

/**
 * Mapa ILUSTRATIVO: cartografia desenhada por código, sem provedor de mapas
 * e sem coordenadas reais. Quando houver integração (Mapbox, MapLibre, Google
 * Maps…), substitua este componente mantendo as mesmas props.
 */

type Props = {
  city: CityInfo | undefined;
  companies: Company[];
  selectedId: string | null;
  hoveredId: string | null;
  savedIds: Set<string>;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  /** reserva espaço à direita (desktop) quando a ficha está aberta */
  sheetOpen?: boolean;
  /** aviso exibido no lugar dos pinos (sem cidade, carregando, sem dados…) */
  emptyMessage?: { title: string; text: string };
};

const ZOOMS = [1, 1.35, 1.8];

/** Posição no mapa ilustrativo: a do dado de demonstração ou uma derivada do id (estável). */
function pinPosition(c: Company): { x: number; y: number } {
  if (c.x !== undefined && c.y !== undefined) return { x: c.x, y: c.y };
  let h = 2166136261;
  for (let i = 0; i < c.id.length; i++) h = Math.imul(h ^ c.id.charCodeAt(i), 16777619);
  const u = (h >>> 0) / 4294967295;
  const v = (Math.imul(h, 2654435761) >>> 0) / 4294967295;
  return { x: 15 + u * 70, y: 15 + v * 70 };
}

/* ------------------------- Cartografia -------------------------- */

function seeded(seedText: string) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const AVENUES = ["Av. das Araucárias", "Av. Horizonte", "R. das Palmeiras", "Via Leste", "Av. Brisa Norte", "R. do Mirante"];

const CityArt = memo(function CityArt({ seed }: { seed: string }) {
  const art = useMemo(() => {
    const r = seeded(seed);
    const rand = (a: number, b: number) => a + r() * (b - a);

    // bairros: malhas com orientações diferentes
    const patches = Array.from({ length: 8 }, (_, i) => {
      const cx = rand(120, 880);
      const cy = rand(120, 880);
      const rad = rand(150, 250);
      const angle = rand(-35, 35);
      const gap = rand(20, 30);
      const pts = Array.from({ length: 9 }, (_, k) => {
        const a = (k / 9) * Math.PI * 2;
        const rr = rad * rand(0.72, 1.08);
        return `${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`;
      }).join(" ");
      const lines: { d: string; major: boolean }[] = [];
      const span = rad * 1.2;
      for (let o = -span, n = 0; o <= span; o += gap, n++) {
        lines.push({ d: `M${cx - span} ${cy + o}H${cx + span}`, major: n % 4 === 0 });
        lines.push({ d: `M${cx + o} ${cy - span}V${cy + span}`, major: n % 5 === 0 });
      }
      return { id: `p${i}`, cx, cy, angle, pts, lines };
    });

    // avenidas principais
    const avenues = Array.from({ length: 4 }, (_, i) => {
      const horizontal = i % 2 === 0;
      const a = rand(150, 850);
      const b = rand(150, 850);
      const c1 = rand(100, 900);
      const c2 = rand(100, 900);
      const d = horizontal
        ? `M-60 ${a} C 300 ${c1}, 700 ${c2}, 1060 ${b}`
        : `M${a} -60 C ${c1} 300, ${c2} 700, ${b} 1060`;
      return { id: `av${i}`, d, name: AVENUES[i % AVENUES.length] };
    });

    // rio
    const ry = rand(560, 820);
    const river = `M-80 ${ry} C 180 ${ry - rand(80, 160)}, 380 ${ry + rand(40, 140)}, 560 ${ry - rand(10, 80)} S 900 ${ry - rand(100, 200)}, 1080 ${ry - rand(20, 120)}`;

    // parques
    const parks = Array.from({ length: 3 }, () => {
      const cx = rand(150, 850);
      const cy = rand(120, 600);
      const pts = Array.from({ length: 7 }, (_, k) => {
        const a = (k / 7) * Math.PI * 2;
        const rr = rand(38, 70);
        return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.75];
      });
      const d =
        `M${pts[0][0]} ${pts[0][1]} ` +
        pts.map((p, k) => {
          const n = pts[(k + 1) % pts.length];
          return `Q ${p[0]} ${p[1]} ${(p[0] + n[0]) / 2} ${(p[1] + n[1]) / 2}`;
        }).join(" ") +
        " Z";
      return d;
    });

    // curvas de relevo
    const contours = Array.from({ length: 5 }, (_, i) => {
      const cx = rand(200, 800);
      const cy = rand(200, 800);
      const rx = 260 + i * 60;
      const ry2 = 200 + i * 50;
      return { cx, cy, rx, ry: ry2, rot: rand(-30, 30) };
    });

    return { patches, avenues, river, parks, contours };
  }, [seed]);

  return (
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true">
      <defs>
        {art.patches.map((p) => (
          <clipPath key={p.id} id={`${seed}-${p.id}`}>
            <polygon points={p.pts} />
          </clipPath>
        ))}
        <radialGradient id={`${seed}-vignette`} cx="50%" cy="50%" r="70%">
          <stop offset="60%" stopColor="#f3f5f9" stopOpacity="0" />
          <stop offset="100%" stopColor="#e6ebf3" stopOpacity="0.9" />
        </radialGradient>
      </defs>

      <rect width="1000" height="1000" fill="#f3f5f9" />

      {art.contours.map((c, i) => (
        <ellipse
          key={i}
          cx={c.cx}
          cy={c.cy}
          rx={c.rx}
          ry={c.ry}
          transform={`rotate(${c.rot} ${c.cx} ${c.cy})`}
          fill="none"
          stroke="#e7ebf2"
          strokeWidth="1.2"
        />
      ))}

      {/* áreas construídas + malha de ruas */}
      {art.patches.map((p) => (
        <g key={p.id} clipPath={`url(#${seed}-${p.id})`}>
          <polygon points={p.pts} fill="#ebeff5" />
          <g transform={`rotate(${p.angle} ${p.cx} ${p.cy})`} stroke="#ffffff" fill="none">
            {p.lines.map((l, i) => (
              <path key={i} d={l.d} strokeWidth={l.major ? 3.2 : 1.8} />
            ))}
          </g>
        </g>
      ))}

      {/* parques */}
      {art.parks.map((d, i) => (
        <path key={i} d={d} fill="#dcebe1" stroke="#d0e3d6" strokeWidth="1.5" />
      ))}

      {/* rio */}
      <path d={art.river} fill="none" stroke="#e1eaf8" strokeWidth="64" strokeLinecap="round" />
      <path d={art.river} fill="none" stroke="#d2e1f6" strokeWidth="46" strokeLinecap="round" />

      {/* anel viário */}
      <ellipse cx="500" cy="500" rx="430" ry="380" fill="none" stroke="#dde3ec" strokeWidth="11" />
      <ellipse cx="500" cy="500" rx="430" ry="380" fill="none" stroke="#fbfcfe" strokeWidth="7" />

      {/* avenidas */}
      {art.avenues.map((a) => (
        <g key={a.id}>
          <path d={a.d} fill="none" stroke="#dfe4ec" strokeWidth="10" strokeLinecap="round" />
          <path id={`${seed}-${a.id}`} d={a.d} fill="none" stroke="#ffffff" strokeWidth="6.5" strokeLinecap="round" />
          <text fontSize="11.5" fontWeight="600" letterSpacing="1.6" fill="#a3acbe" dy="-8">
            <textPath href={`#${seed}-${a.id}`} startOffset="38%">
              {a.name.toUpperCase()}
            </textPath>
          </text>
        </g>
      ))}

      <rect width="1000" height="1000" fill={`url(#${seed}-vignette)`} />
    </svg>
  );
});

/* --------------------------- Marcadores -------------------------- */

function SelectedPin({ company }: { company: Company }) {
  return (
    <span className="pop relative block" style={{ width: 38, height: 48 }}>
      <span className="marker-halo absolute left-1/2 top-[44px] size-6 rounded-full bg-blue/35" aria-hidden="true" />
      <svg viewBox="0 0 38 48" className="absolute inset-0 drop-shadow-[0_8px_12px_rgba(31,91,255,0.45)]" aria-hidden="true">
        <path
          d="M19 47c-1.2 0-2-.9-2.6-1.8C11.6 38.3 2 29.7 2 19A17 17 0 0 1 36 19c0 10.7-9.6 19.3-14.4 26.2-.6.9-1.4 1.8-2.6 1.8Z"
          fill="#1f5bff"
          stroke="#fff"
          strokeWidth="2.5"
        />
      </svg>
      <span className="absolute left-1/2 top-[19px] flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-white">
        <SegmentIcon segment={company.segment} size={16} />
      </span>
    </span>
  );
}

/* ----------------------------- Mapa ------------------------------ */

export function MapCanvas({
  city,
  companies,
  selectedId,
  hoveredId,
  savedIds,
  onSelect,
  onHover,
  sheetOpen = false,
  emptyMessage,
}: Props) {
  const [zoomIndex, setZoomIndex] = useState(0);
  const zoom = ZOOMS[zoomIndex];
  const selected = companies.find((c) => c.id === selectedId);
  const selectedPos = selected ? pinPosition(selected) : null;

  // leve deslocamento em direção à empresa selecionada
  const dx = selectedPos ? (50 - selectedPos.x) * 0.35 : 0;
  const dy = selectedPos ? (50 - selectedPos.y) * 0.35 : 0;
  const seed = city ? `${city.state}-${city.name}`.replace(/\W/g, "") : "vazio";

  return (
    <div className="relative size-full overflow-hidden bg-[#f3f5f9]">
      <div
        className={cx(
          "absolute inset-y-0 left-0 right-0 transition-[right] duration-700 ease-[var(--ease-out-expo)]",
          sheetOpen && "lg:right-[392px] xl:right-[412px]",
        )}
      >
        <div
          className="absolute inset-[-12%] transition-transform duration-[900ms] ease-[var(--ease-out-expo)]"
          style={{ transform: `translate(${dx}%, ${dy}%) scale(${zoom})`, ["--z" as string]: zoom }}
        >
          <CityArt seed={seed} />

          {/* área de busca com varredura lenta */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[62%] -translate-x-1/2 -translate-y-1/2">
            <div className="absolute inset-0 rounded-full border border-blue/25 bg-[radial-gradient(closest-side,rgba(31,91,255,0.07),rgba(31,91,255,0.02)_70%,transparent)]" />
            <div className="absolute inset-[18%] rounded-full border border-dashed border-blue/15" />
            <div className="radar-spin absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,rgba(31,91,255,0.12),rgba(31,91,255,0.02)_10%,transparent_16%)]" />
            <span className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-blue shadow-[0_0_0_6px_rgba(31,91,255,0.15)]" />
          </div>

          {city?.districts.map((d) => (
            <span
              key={d.name}
              className="pointer-events-none absolute whitespace-nowrap text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#7d879b] [text-shadow:0_0_3px_#f3f5f9,0_0_6px_#f3f5f9]"
              style={{
                left: `${12 + d.x * 0.76}%`,
                top: `${12 + d.y * 0.76}%`,
                transform: "translate(-50%,-50%) scale(calc(1 / var(--z)))",
              }}
            >
              {d.name}
            </span>
          ))}

          {companies.map((c, i) => {
            const isSelected = c.id === selectedId;
            const isHovered = c.id === hoveredId && !isSelected;
            const isSaved = savedIds.has(c.id);
            const pos = pinPosition(c);
            return (
              <div
                key={`${seed}-${c.id}`}
                className="pin-pop absolute"
                style={{
                  left: `${12 + pos.x * 0.76}%`,
                  top: `${12 + pos.y * 0.76}%`,
                  zIndex: isSelected ? 30 : isHovered ? 20 : 10,
                  ["--d" as string]: `${i * 40}ms`,
                }}
              >
                <div style={{ transform: "scale(calc(1 / var(--z)))" }}>
                  <button
                    type="button"
                    onClick={() => onSelect(c.id)}
                    onMouseEnter={() => onHover(c.id)}
                    onMouseLeave={() => onHover(null)}
                    onFocus={() => onHover(c.id)}
                    onBlur={() => onHover(null)}
                    aria-label={`${c.name}, ${c.segment}, ${c.district}${isSaved ? ", salvo como lead" : ""}`}
                    aria-pressed={isSelected}
                    className={cx(
                      "group relative flex items-center justify-center rounded-full focus-visible:outline-offset-2",
                      isSelected ? "-translate-y-6" : "size-7",
                    )}
                  >
                    {isSelected ? (
                      <SelectedPin company={c} />
                    ) : (
                      <span
                        className={cx(
                          "relative flex items-center justify-center rounded-full border-[2.5px] border-white shadow-[0_2px_6px_rgba(10,16,34,0.3)] transition-[transform,background-color] duration-300 ease-[var(--ease-out-expo)]",
                          isHovered ? "size-4 scale-125 bg-blue" : isSaved ? "size-4 bg-blue" : "size-3.5 bg-ink group-hover:scale-125 group-hover:bg-blue",
                        )}
                      >
                        {isSaved && <span className="size-1 rounded-full bg-white" />}
                      </span>
                    )}

                    {(isHovered || isSelected) && (
                      <span
                        className={cx(
                          "pop pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-[10px] px-2.5 py-1.5 text-left shadow-[0_10px_24px_-10px_rgba(10,16,34,0.55)]",
                          isSelected ? "bottom-full mb-1.5 bg-ink text-white" : "bottom-full mb-1 border border-line bg-surface text-ink",
                        )}
                      >
                        <span className="block text-[12px] font-semibold leading-tight">{c.name}</span>
                        <span className={cx("block text-[11px] leading-tight", isSelected ? "text-haze" : "text-muted")}>
                          {c.segment} · {c.district}
                          {isSaved ? " · salvo" : ""}
                        </span>
                      </span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* controles */}
      <div className="absolute bottom-4 right-4 z-10 flex flex-col overflow-hidden rounded-xl border border-line bg-surface/95 shadow-[0_10px_30px_-12px_rgba(10,16,34,0.35)] backdrop-blur">
        {[
          { label: "Aproximar", icon: <IconPlus size={17} />, disabled: zoomIndex === ZOOMS.length - 1, run: () => setZoomIndex((z) => Math.min(z + 1, ZOOMS.length - 1)) },
          { label: "Afastar", icon: <IconMinus size={17} />, disabled: zoomIndex === 0, run: () => setZoomIndex((z) => Math.max(z - 1, 0)) },
          { label: "Centralizar mapa", icon: <IconTarget size={17} />, disabled: false, run: () => setZoomIndex(0) },
        ].map((b, i) => (
          <button
            key={b.label}
            type="button"
            aria-label={b.label}
            title={b.label}
            disabled={b.disabled}
            onClick={b.run}
            className={cx(
              "flex size-10 items-center justify-center text-ink-soft transition-[background-color,color] duration-200 hover:bg-paper hover:text-ink active:bg-line/60 disabled:opacity-30",
              i > 0 && "border-t border-line",
            )}
          >
            {b.icon}
          </button>
        ))}
      </div>

      <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-surface/95 px-3 py-2 text-[11px] text-muted shadow-sm backdrop-blur">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-2 border-white bg-ink shadow-sm" />
          Empresa
        </span>
        <span className="flex items-center gap-1.5">
          <span className="flex size-2.5 items-center justify-center rounded-full border-2 border-white bg-blue shadow-sm" />
          Lead salvo
        </span>
        <span className="hidden border-l border-line pl-3 font-medium text-ink-soft sm:inline">Mapa ilustrativo, sem dados reais</span>
      </div>

      {companies.length === 0 && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-6">
          <div
            key={emptyMessage?.title ?? "vazio"}
            className="pop max-w-xs rounded-2xl border border-line bg-surface/95 p-5 text-center shadow-[0_20px_40px_-20px_rgba(10,16,34,0.35)] backdrop-blur"
          >
            <p className="text-sm font-semibold text-ink">{emptyMessage?.title ?? "Nenhuma empresa nesta área"}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              {emptyMessage?.text ?? "Ajuste os filtros ou escolha outra cidade."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
