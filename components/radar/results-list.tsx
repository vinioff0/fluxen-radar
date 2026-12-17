"use client";

import { useEffect, useRef } from "react";
import { noneOf, type Company, type Segment } from "./data";
import { IconBookmarkFilled, IconClose } from "./icons";
import { SaveLeadButton } from "./save-lead-button";
import { SegmentIcon } from "./segment-icon";
import { cx } from "./ui";
import { offerInfo, opportunityReason } from "@/lib/offers";
import { useOfferKind } from "./offer-kind-store";

type Props = {
  companies: Company[];
  selectedId: string | null;
  hoveredId: string | null;
  savedIds: Set<string>;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  listKey: string;
  /** filtros ativos, para explicar resultados vazios ou parciais */
  activeFilters?: {
    city: string;
    query: string;
    segments: Segment[];
    /** segmentos marcados sem nenhuma empresa nesta cidade */
    emptySegments: Segment[];
    onRemoveSegments: (segments: Segment[]) => void;
    onClearQuery: () => void;
    /** filtro “só oportunidades” ligado */
    onlyOpportunities: boolean;
    onShowAll: () => void;
    /** quantas empresas a busca trouxe, antes dos filtros */
    foundTotal: number;
    /** busca por segmento (Google): o segmento buscado */
    searchedSegment?: Segment;
  };
};

/** Pílula de filtro ativo com botão para removê-lo. */
function ActiveFilter({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remover filtro ${label}`}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface pl-2.5 pr-1.5 text-[12.5px] font-medium text-ink-soft transition-[border-color,color,transform] duration-200 hover:border-line-strong hover:text-ink active:scale-[0.97]"
    >
      {label}
      <IconClose size={13} className="text-muted" />
    </button>
  );
}

export function ResultsList({
  companies,
  selectedId,
  hoveredId,
  savedIds,
  onSelect,
  onHover,
  listKey,
  activeFilters,
}: Props) {
  const itemRefs = useRef(new Map<string, HTMLLIElement>());
  const offerKind = useOfferKind();
  const offer = offerInfo(offerKind);

  // Seleção feita pelo mapa: traz o item correspondente para a área visível da lista.
  useEffect(() => {
    if (!selectedId) return;
    itemRefs.current.get(selectedId)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  if (companies.length === 0) {
    const f = activeFilters;
    const where = f?.city ? ` em ${f.city}` : "";
    let title = "Nenhuma empresa encontrada";
    let text = "Tente outro segmento ou uma cidade vizinha.";
    if (f && f.foundTotal === 0) {
      title = `${noneOf(f.searchedSegment)} no Google${where}`;
      text = "O Google não trouxe resultados para esta busca. Tente outro segmento ou uma cidade vizinha.";
    } else if (f?.query) {
      title = `Nada encontrado para “${f.query}”`;
      text = "A busca por nome ou bairro filtra só as empresas já carregadas. Apague o texto para ver todas.";
    } else if (f?.onlyOpportunities) {
      title = `${noneOf(f.searchedSegment ?? (f.segments.length === 1 ? f.segments[0] : undefined))} ${offer.countLabel ?? ""}${where}`;
      text = "Nenhuma empresa desta busca passa no critério do que você vende. Tente outro segmento, uma cidade vizinha ou carregue mais resultados.";
    } else if (f && f.segments.length > 0) {
      title = "Nenhuma empresa com os segmentos marcados";
      text = `${f.city} tem empresas, mas nenhuma destes segmentos. Desmarque algum:`;
    }
    return (
      <div role="status" className="pop rounded-2xl border border-dashed border-line-strong bg-paper/50 px-5 py-9 text-center">
        <p className="text-[15px] font-semibold text-ink">{title}</p>
        <p className="mx-auto mt-1.5 max-w-[36ch] text-[13px] leading-relaxed text-muted">{text}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-1.5">
          {f?.query && <ActiveFilter label={`Busca: “${f.query}”`} onRemove={f.onClearQuery} />}
          {f?.onlyOpportunities && f.foundTotal > 0 && !f.query && (
            <button
              type="button"
              onClick={f.onShowAll}
              className="inline-flex h-9 items-center rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-paper"
            >
              Mostrar todas as empresas
            </button>
          )}
          {f && !f.searchedSegment && f.segments.length > 0 && !f.query && !f.onlyOpportunities &&
            f.segments.map((s) => <ActiveFilter key={s} label={s} onRemove={() => f.onRemoveSegments([s])} />)}
        </div>
      </div>
    );
  }

  const partial = activeFilters && activeFilters.emptySegments.length > 0 ? activeFilters : null;

  return (
    <>
      {partial && (
        <p role="status" className="mx-1.5 mb-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12.5px] leading-relaxed text-muted">
          Nenhuma empresa de {partial.emptySegments.join(", ")} em {partial.city}.
          <button
            type="button"
            onClick={() => partial.onRemoveSegments(partial.emptySegments)}
            className="font-medium text-blue-ink transition-colors hover:text-blue-ink"
          >
            Desmarcar
          </button>
        </p>
      )}
      <ul className="space-y-1.5" aria-label="Empresas encontradas">
        {companies.map((c, i) => {
          const selected = c.id === selectedId;
          const hovered = c.id === hoveredId && !selected;
          const saved = savedIds.has(c.id);
          return (
            <li
              key={`${listKey}-${c.id}`}
              ref={(el) => {
                if (el) itemRefs.current.set(c.id, el);
                else itemRefs.current.delete(c.id);
              }}
              className="list-in scroll-my-16"
              style={{ ["--d" as string]: `${Math.min(i, 10) * 28}ms` }}
            >
              <div
                className={cx(
                  "group relative flex items-center gap-3 rounded-2xl border px-3 py-3 transition-[background-color,border-color,box-shadow,transform] duration-300 ease-[var(--ease-out-expo)]",
                  selected
                    ? "border-blue/60 bg-blue-tint/70 shadow-[0_0_0_3px_rgba(31,91,255,0.1)]"
                    : hovered
                      ? "border-line-strong bg-surface shadow-[0_6px_18px_-12px_rgba(10,16,34,0.35)]"
                      : "border-transparent hover:border-line hover:bg-surface hover:shadow-[0_6px_18px_-12px_rgba(10,16,34,0.35)]",
                )}
                onMouseEnter={() => onHover(c.id)}
                onMouseLeave={() => onHover(null)}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    "relative flex size-10 shrink-0 items-center justify-center rounded-xl transition-[background-color,color,transform] duration-300 ease-[var(--ease-out-expo)]",
                    selected
                      ? "bg-blue text-white shadow-[0_6px_14px_-6px_rgba(31,91,255,0.8)]"
                      : "bg-paper text-ink-soft ring-1 ring-line group-hover:scale-105 group-hover:text-ink",
                  )}
                >
                  <SegmentIcon segment={c.segment} size={19} />
                  {saved && !selected && (
                    <span className="pop absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-blue text-white ring-2 ring-surface">
                      <IconBookmarkFilled size={9} />
                    </span>
                  )}
                </span>

                <button
                  type="button"
                  onClick={() => onSelect(c.id)}
                  aria-pressed={selected}
                  className="min-w-0 flex-1 text-left after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-blue"
                >
                  <span className={cx("block truncate text-[14.5px] font-semibold tracking-[-0.01em]", selected ? "text-blue-ink" : "text-ink")}>
                    {c.name}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 truncate text-[12.5px] text-muted">
                    <span className="truncate">{c.segment}</span>
                    {c.district && (
                      <>
                        <span aria-hidden="true" className="size-0.5 shrink-0 rounded-full bg-muted/60" />
                        <span className="truncate">{c.district}</span>
                      </>
                    )}
                    {opportunityReason(offerKind, c) && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded bg-signal/12 px-1.5 py-px text-[11px] font-medium text-signal">
                        <span aria-hidden="true" className="size-1.5 rounded-full bg-signal shadow-[0_0_6px_var(--color-signal)]" />
                        {opportunityReason(offerKind, c)}
                      </span>
                    )}
                    {c.flags?.closed && (
                      <span className="shrink-0 rounded bg-warn/10 px-1.5 py-px text-[11px] font-medium text-warn">Fechada</span>
                    )}
                    {!c.flags?.closed && c.flags?.outsideCity && (
                      <span className="shrink-0 rounded bg-warn/10 px-1.5 py-px text-[11px] font-medium text-warn">Outra cidade</span>
                    )}
                    {saved && (
                      <>
                        <span aria-hidden="true" className="size-0.5 shrink-0 rounded-full bg-muted/60" />
                        <span className="shrink-0 font-medium text-blue-ink">Salvo</span>
                      </>
                    )}
                  </span>
                </button>

                <SaveLeadButton
                  company={c}
                  compact
                  className={cx(
                    "relative z-10 transition-opacity duration-200",
                    !saved && !selected && "opacity-60 group-hover:opacity-100 focus-visible:opacity-100",
                  )}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
