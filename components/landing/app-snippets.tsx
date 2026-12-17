// Recortes da interface real do Radar (tema escuro), com dados FICTÍCIOS, para ilustrar a página.
// Ficam dentro de .cabine: usam os mesmos tokens e classes do app (gpin, glass-dark, panel-glass).

import type { CSSProperties, ReactNode } from "react";

export function SnippetFrame({ children, label = "Exemplo ilustrativo", className = "" }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <div className={`cabine overflow-hidden rounded-[22px] border border-white/10 bg-night shadow-[0_30px_60px_-30px_rgba(5,10,24,0.7)] ${className}`}>
      <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-2.5">
        <span className="flex items-center gap-1.5" aria-hidden="true">
          <span className="size-2 rounded-full bg-line-strong" />
          <span className="size-2 rounded-full bg-line-strong" />
          <span className="size-2 rounded-full bg-line-strong" />
        </span>
        <span className="text-[11px] text-muted">{label}</span>
      </div>
      {children}
    </div>
  );
}

function Chip({ on, children }: { on?: boolean; children: ReactNode }) {
  return (
    <span
      className={`inline-flex h-8 items-center rounded-[9px] border px-2.5 text-[12.5px] font-medium ${
        on ? "border-blue bg-blue text-white" : "border-line bg-surface text-ink-soft"
      }`}
    >
      {children}
    </span>
  );
}

function NoSite() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded bg-signal/12 px-1.5 py-px text-[11px] font-medium text-signal">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-signal" />
      Sem site
    </span>
  );
}

/* --------------------------- Busca --------------------------- */

export function SnippetSearch({ city = "Belo Horizonte, MG", segment = "Salões de beleza" }: { city?: string; segment?: string }) {
  const segments = ["Restaurantes", "Cafeterias", "Clínicas", "Academias", "Salões de beleza", "Pet shops", "Oficinas", "Contabilidade"];
  return (
    <div className="space-y-4 bg-surface p-5">
      <div>
        <p className="text-[12px] font-medium text-ink-soft">Cidade</p>
        <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-blue bg-surface px-3.5 py-3 text-[14px] font-medium text-ink shadow-[0_0_0_4px_var(--color-blue-tint)]">
          <svg viewBox="0 0 20 20" className="size-4 text-blue-ink" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <path d="M10 17s5.5-4.6 5.5-9A5.5 5.5 0 0 0 4.5 8c0 4.4 5.5 9 5.5 9Z" strokeLinejoin="round" />
            <circle cx="10" cy="8" r="2" />
          </svg>
          {city}
        </div>
      </div>
      <div>
        <p className="text-[12px] font-medium text-ink-soft">Segmento</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {segments.map((s) => (
            <Chip key={s} on={s === segment}>
              {s}
            </Chip>
          ))}
        </div>
        <p className="mt-2.5 text-[12px] text-muted">Um segmento por busca. Cada busca traz até 20 empresas.</p>
      </div>
    </div>
  );
}

/* ---------------------------- Mapa ---------------------------- */

const PINS: { x: number; y: number; site: boolean }[] = [
  { x: 30, y: 34, site: false },
  { x: 46, y: 26, site: true },
  { x: 62, y: 30, site: false },
  { x: 70, y: 52, site: false },
  { x: 54, y: 48, site: true },
  { x: 38, y: 58, site: false },
  { x: 24, y: 52, site: true },
  { x: 58, y: 70, site: false },
  { x: 44, y: 76, site: true },
  { x: 76, y: 36, site: false },
  { x: 34, y: 44, site: false },
  { x: 66, y: 64, site: true },
];

/** Contorno ilustrativo de um município: as empresas ficam todas dentro dele. */
const BORDER = "M18 30 L34 16 L58 14 L80 24 L86 46 L78 70 L60 86 L36 84 L20 68 L12 48 Z";

export function SnippetMap({ boundary = false, onlyWithout = false, className = "aspect-[4/3]" }: { boundary?: boolean; onlyWithout?: boolean; className?: string }) {
  return (
    <div className={`map-dark relative overflow-hidden bg-[#071029] ${className}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
        <g stroke="#14224d" fill="none" strokeLinecap="round">
          <path d="M0 40 C 30 36, 60 46, 100 34" strokeWidth="1.6" />
          <path d="M42 0 C 46 30, 40 70, 52 100" strokeWidth="1.6" />
          <path d="M0 70 C 30 64, 70 76, 100 66" strokeWidth="0.9" />
          <path d="M72 0 C 68 40, 80 70, 74 100" strokeWidth="0.9" />
        </g>
        {boundary && (
          <path d={BORDER} fill="rgba(111,151,255,0.06)" stroke="#6f97ff" strokeOpacity="0.7" strokeWidth="0.6" strokeDasharray="2 1.6" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      {PINS.map((p, i) => (
        <span
          key={i}
          className="absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${p.x}%`, top: `${p.y}%`, opacity: onlyWithout && p.site ? 0.18 : 1 }}
        >
          <span className={`gpin ${p.site ? "gpin-has-site" : ""}`} style={{ ["--d" as string]: `${i * 60}ms` } as CSSProperties}>
            <span className="gpin-dot" />
          </span>
        </span>
      ))}
      {boundary && (
        <span className="glass-dark absolute left-3 top-3 rounded-xl px-3 py-2 text-[12px] font-medium text-white">Limite do município</span>
      )}
    </div>
  );
}

/* ------------------------ Oportunidades ------------------------ */

export function SnippetOpportunity({ found = 20, without = 13, segment = "salões de beleza" }: { found?: number; without?: number; segment?: string }) {
  const share = without / found;
  return (
    <div className="space-y-3 bg-surface p-5">
      <p className="flex items-baseline justify-between text-[13px] text-ink-soft">
        <span>
          <span className="text-[17px] font-semibold tabular-nums text-signal">{without}</span> de {found} {segment} sem site
        </span>
        <span className="tabular-nums text-muted">{Math.round(share * 100)}%</span>
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-paper">
        <div className="h-full rounded-full bg-signal shadow-[0_0_10px_var(--color-signal)]" style={{ width: `${share * 100}%` }} />
      </div>
      <div className="flex items-start gap-3 rounded-xl border border-line px-3.5 py-3">
        <span className="relative mt-0.5 inline-flex h-4 w-7 shrink-0 items-center rounded-full bg-blue">
          <span className="absolute right-0.5 size-3 rounded-full bg-white" />
        </span>
        <span>
          <span className="block text-[13.5px] font-medium text-ink">Só empresas sem site</span>
          <span className="mt-0.5 block text-[12px] text-muted">Nenhum site cadastrado no Google.</span>
        </span>
      </div>
    </div>
  );
}

/* ---------------------------- Mensagem ---------------------------- */

export function SnippetMessage({ withChooser = true }: { withChooser?: boolean }) {
  return (
    <div className="space-y-3 bg-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[16px] font-semibold text-ink">Studio Lumi Cabelos</p>
          <p className="mt-0.5 flex items-center gap-2 text-[12px] text-muted">
            Salões de beleza · Savassi <NoSite />
          </p>
        </div>
      </div>
      {withChooser && (
        <div className="grid grid-cols-2 gap-2 text-[12.5px] font-semibold">
          <span className="flex h-9 items-center justify-center rounded-lg bg-blue text-white">Escrever com IA</span>
          <span className="flex h-9 items-center justify-center rounded-lg border border-line font-medium text-ink">Usar mensagem pronta</span>
        </div>
      )}
      <p className="rounded-xl border border-line bg-surface px-3.5 py-3 text-[13px] leading-relaxed text-ink">
        Olá, tudo bem? Aqui é Ana, da Studio Norte. Encontrei o Studio Lumi no Google Maps aí na Savassi e notei que não há
        um site de vocês cadastrado por lá. Posso te mostrar uma ideia de agendamento online, sem compromisso?
      </p>
      <div className="grid grid-cols-2 gap-2 text-[13px] font-semibold">
        <span className="flex h-10 items-center justify-center rounded-lg border border-line font-medium text-ink">Copiar</span>
        <span className="flex h-10 items-center justify-center rounded-lg bg-whatsapp text-white">Abrir no WhatsApp</span>
      </div>
    </div>
  );
}

/* ---------------------------- Leads ---------------------------- */

const BOARD = [
  { title: "A contatar", cards: [{ name: "Pet Bom Pelo", note: "Ligar à tarde" }, { name: "Oficina Dois Irmãos", note: "" }] },
  { title: "Em conversa", cards: [{ name: "Studio Lumi Cabelos", note: "Pediu exemplo de agenda online" }] },
  { title: "Proposta enviada", cards: [{ name: "Café Ponto Doce", note: "Retornar na quinta" }] },
];

export function SnippetBoard() {
  return (
    <div className="grid grid-cols-3 gap-2.5 bg-night p-4">
      {BOARD.map((col) => (
        <div key={col.title} className="min-w-0 rounded-xl border border-line bg-surface/60 p-2">
          <p className="flex items-center justify-between px-1 text-[11.5px] font-semibold text-ink-soft">
            <span className="truncate">{col.title}</span>
            <span className="tabular-nums text-muted">{col.cards.length}</span>
          </p>
          <ul className="mt-2 space-y-2">
            {col.cards.map((c) => (
              <li key={c.name} className="rounded-lg border border-line bg-surface p-2.5">
                <p className="truncate text-[12.5px] font-semibold text-ink">{c.name}</p>
                <div className="mt-1.5">
                  <NoSite />
                </div>
                {c.note && <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-snug text-muted">{c.note}</p>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
