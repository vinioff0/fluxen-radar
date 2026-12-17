"use client";

import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { whatsappLink, whatsappNumber } from "@/lib/whatsapp";
import { FollowUpBadge } from "./follow-ups";
import { useLeadCompany } from "./lead-company";
import { IconPin } from "./icons";
import { LEAD_STATUSES, updateLead, type LeadStatus, type SavedLead, registerContact } from "./leads-store";
import { cx, SegmentTag } from "./ui";

/** Cor do marcador de cada coluna (só o ponto; o texto fica no tom do tema). */
const STATUS_DOT: Record<LeadStatus, string> = {
  "A contatar": "bg-blue-bright",
  "Em conversa": "bg-signal",
  "Proposta enviada": "bg-warn",
  Fechado: "bg-whatsapp",
  "Sem interesse": "bg-muted",
};

const DRAG_TYPE = "application/x-fluxen-lead";

/**
 * Quadro de leads: uma coluna por status.
 * Três jeitos de mudar o status: arrastar o cartão, Alt + seta para os lados com o cartão em foco,
 * ou o seletor "Mover para" de cada cartão. Cada mudança é anunciada para leitores de tela.
 */
export function LeadsBoard({ leads }: { leads: SavedLead[] }) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<LeadStatus | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");

  function move(lead: SavedLead, name: string, status: LeadStatus, keepFocus = false) {
    if (lead.status === status) return;
    updateLead(lead.companyId, { status });
    setAnnounce(`${name} movido para ${status}.`);
    setFocusId(keepFocus ? lead.companyId : null);
  }

  function onDrop(e: DragEvent, status: LeadStatus, names: Map<string, string>) {
    e.preventDefault();
    setOver(null);
    const id = e.dataTransfer.getData(DRAG_TYPE);
    const lead = leads.find((l) => l.companyId === id);
    if (lead) move(lead, names.get(id) ?? "Lead", status);
  }

  // Nomes resolvidos pelos cartões, para os anúncios.
  const [names] = useState(() => new Map<string, string>());

  return (
    <>
      <p className="mb-4 text-[13px] text-muted">
        Arraste os cartões entre as colunas. No teclado, use Alt + seta para a esquerda ou direita.
      </p>
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
      <div className="scroll-thin -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:scroll-px-6 sm:px-6 xl:snap-none">
        {LEAD_STATUSES.map((status) => {
          const items = leads.filter((l) => l.status === status);
          return (
            <section
              key={status}
              aria-label={`${status}: ${items.length} ${items.length === 1 ? "lead" : "leads"}`}
              data-over={over === status}
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (over !== status) setOver(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
              }}
              onDrop={(e) => onDrop(e, status, names)}
              className="board-col flex w-[272px] shrink-0 snap-start flex-col rounded-2xl border border-line bg-surface/60 transition-colors xl:w-auto xl:min-w-0 xl:flex-1"
            >
              <h2 className="flex items-center gap-2 px-3.5 pb-2 pt-3.5 text-[13.5px] font-semibold text-ink">
                <span aria-hidden="true" className={cx("size-2 rounded-full", STATUS_DOT[status])} />
                {status}
                <span className="ml-auto font-mono text-[12px] font-normal tabular-nums text-muted">{items.length}</span>
              </h2>
              <ul className="flex min-h-24 flex-1 flex-col gap-2 p-2">
                {items.map((lead) => (
                  <BoardCard
                    key={lead.companyId}
                    lead={lead}
                    focus={focusId === lead.companyId}
                    dragging={dragging === lead.companyId}
                    onName={(n) => names.set(lead.companyId, n)}
                    onDragStart={() => setDragging(lead.companyId)}
                    onDragEnd={() => {
                      setDragging(null);
                      setOver(null);
                    }}
                    onMove={(to, keepFocus) => move(lead, names.get(lead.companyId) ?? "Lead", to, keepFocus)}
                  />
                ))}
                {items.length === 0 && (
                  <li className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-line px-3 py-6 text-center text-[12.5px] text-muted">
                    Nenhum lead aqui
                  </li>
                )}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

function BoardCard({
  lead,
  focus,
  dragging,
  onName,
  onDragStart,
  onDragEnd,
  onMove,
}: {
  lead: SavedLead;
  focus: boolean;
  dragging: boolean;
  onName: (name: string) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
  onMove: (status: LeadStatus, keepFocus?: boolean) => void;
}) {
  const resolved = useLeadCompany(lead);
  const ref = useRef<HTMLLIElement>(null);
  const company = resolved.status === "ready" ? resolved.company : null;
  const name = company?.name ?? "Empresa indisponível";

  useEffect(() => {
    onName(name);
  }, [name, onName]);

  // Depois de mover pelo teclado o cartão muda de coluna (é montado de novo): devolve o foco a ele.
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);

  function onKeyDown(e: KeyboardEvent<HTMLLIElement>) {
    if (e.target !== e.currentTarget || !e.altKey) return;
    const i = LEAD_STATUSES.indexOf(lead.status);
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1;
    if (next < 0 || next >= LEAD_STATUSES.length) return;
    e.preventDefault();
    onMove(LEAD_STATUSES[next], true);
  }

  const wa = company?.phone ? whatsappNumber(company.phone) : null;
  const statusId = `mover-${lead.companyId}`;

  return (
    <li
      ref={ref}
      tabIndex={0}
      draggable
      data-dragging={dragging}
      aria-label={`${name}, ${lead.status}`}
      onKeyDown={onKeyDown}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, lead.companyId);
        e.dataTransfer.effectAllowed = "move";
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className="board-card cursor-grab rounded-xl border border-line bg-paper p-3 hover:border-line-strong active:cursor-grabbing"
    >
      {company ? (
        <>
          <h3 className="text-[14px] font-semibold leading-snug text-ink">{company.name}</h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <SegmentTag>{company.segment}</SegmentTag>
            {!company.hasWebsite && <span className="text-[12px] font-medium text-signal">Sem site</span>}
          </div>
          <p className="mt-1.5 flex items-center gap-1 text-[12.5px] text-muted">
            <IconPin size={13} />
            <span className="truncate">
              {company.city} – {company.state}
            </span>
          </p>
        </>
      ) : (
        <p className="text-[13px] text-muted">
          {resolved.status === "loading"
            ? "Carregando dados da empresa…"
            : resolved.status === "error"
              ? "Não foi possível carregar esta empresa."
              : "Empresa não encontrada no Google. Ela pode ter fechado."}
        </p>
      )}

      <FollowUpBadge lead={lead} />
      {lead.note && <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-ink-soft">{lead.note}</p>}

      <div className="mt-3 flex items-center gap-2">
        <label htmlFor={statusId} className="sr-only">
          Mover {name} para
        </label>
        <select
          id={statusId}
          value={lead.status}
          onChange={(e) => onMove(e.target.value as LeadStatus)}
          className="h-8 min-w-0 flex-1 cursor-pointer rounded-lg border border-line bg-surface px-2 text-[12.5px] text-ink-soft outline-none transition-colors hover:border-line-strong focus:border-blue"
        >
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === lead.status ? s : `Mover para ${s}`}
            </option>
          ))}
        </select>
        {wa && (
          <a
            href={whatsappLink(wa.digits, lead.note || undefined)}
            onClick={() => company && void registerContact(company)}
            target="_blank"
            rel="noopener noreferrer"
            draggable={false}
            aria-label={`Abrir WhatsApp de ${name}`}
            className="inline-flex h-8 shrink-0 items-center rounded-lg bg-whatsapp px-2.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-whatsapp-strong"
          >
            WhatsApp
          </a>
        )}
      </div>
    </li>
  );
}
