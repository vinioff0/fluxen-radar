"use client";

import Link from "next/link";
import { useState } from "react";
import { companySource } from "./company-source";
import { IconArrowRight, IconBookmark, IconKanban, IconList, IconPhone, IconPin, IconTrash } from "./icons";
import { FollowUpPicker, FollowUpToday } from "./follow-ups";
import { LeadsBoard } from "./leads-board";
import { useLeadCompany } from "./lead-company";
import {
  LEAD_STATUSES,
  removeLead,
  retryLeads,
  updateLead,
  useLeadsState,
  type LeadStatus,
  type SavedLead,
} from "./leads-store";
import { SegmentIcon } from "./segment-icon";
import { cx, DemoBadge, IconButton, SegmentTag, SelectField } from "./ui";

const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" });

export function LeadsView() {
  const { status, leads: rows, error } = useLeadsState();
  const [view, setView] = useState<"lista" | "quadro">("lista");
  const ready = status === "ready" && rows.length > 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold tracking-[-0.02em] text-ink">Leads salvos</h1>
          <span className="font-mono text-[12px] tabular-nums text-muted">{rows.length}</span>
          {companySource.isDemo && <DemoBadge />}
        </div>
        {ready && (
          <div role="group" aria-label="Forma de exibir os leads" className="flex rounded-[10px] border border-line bg-paper p-0.5">
            {(
              [
                ["lista", "Lista", IconList],
                ["quadro", "Quadro", IconKanban],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={cx(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13.5px] font-medium transition-colors",
                  view === value ? "bg-blue-tint text-ink" : "text-muted hover:text-ink",
                )}
              >
                <Icon size={16} />
                {label}
              </button>
            ))}
          </div>
        )}
      </header>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto bg-paper">
        <div className={cx("mx-auto px-4 py-6 sm:px-6 sm:py-8", view === "quadro" && ready ? "max-w-[1480px]" : "max-w-5xl")}>
          {error && (
            <p role="alert" className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-[13.5px] text-danger">
              {error}
              {status === "error" && (
                <button type="button" onClick={retryLeads} className="font-medium underline underline-offset-2">
                  Tentar de novo
                </button>
              )}
            </p>
          )}
          {status === "loading" || status === "idle" ? (
            <ul aria-busy="true" aria-label="Carregando leads" className="overflow-hidden rounded-2xl border border-line bg-surface">
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex items-center gap-4 border-b border-line px-5 py-5 last:border-b-0">
                  <span className="size-10 shrink-0 animate-pulse rounded-xl bg-paper" />
                  <span className="flex-1 space-y-2">
                    <span className="block h-3 w-1/3 animate-pulse rounded bg-paper" />
                    <span className="block h-2.5 w-1/2 animate-pulse rounded bg-paper" />
                  </span>
                </li>
              ))}
            </ul>
          ) : status === "error" ? null : rows.length === 0 ? (
            <div className="mx-auto mt-10 max-w-md rounded-3xl border border-line bg-surface px-6 py-12 text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-blue-tint text-blue-ink">
                <IconBookmark size={22} />
              </span>
              <h2 className="mt-5 text-lg font-semibold text-ink">Nenhum lead salvo ainda</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                No Radar, abra a ficha de uma empresa e use “Salvar como lead”. Ela aparece aqui para você acompanhar o
                contato.
              </p>
              <Link
                href="/radar"
                className="mt-6 inline-flex h-10 items-center gap-2 rounded-[10px] bg-blue px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-strong"
              >
                Ir para o Radar
                <IconArrowRight size={16} />
              </Link>
            </div>
          ) : view === "quadro" ? (
            <>
              <FollowUpToday leads={rows} />
              <LeadsBoard leads={rows} />
            </>
          ) : (
            <>
              <FollowUpToday leads={rows} />
              <p className="mb-4 text-[13px] text-muted">
                Atualize o status conforme avança no contato e marque o próximo contato. As anotações são salvas automaticamente.
              </p>
              <ul className="overflow-hidden rounded-2xl border border-line bg-surface">
                {rows.map((lead, i) => (
                  <LeadRow key={lead.companyId} lead={lead} index={i} />
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Linha do lead ----------------------------- */

function LeadRow({ lead, index }: { lead: SavedLead; index: number }) {
  const resolved = useLeadCompany(lead);

  if (resolved.status !== "ready") {
    return (
      <li className="flex items-center gap-4 border-b border-line px-4 py-5 last:border-b-0 sm:px-5">
        <span aria-hidden="true" className="size-10 shrink-0 animate-pulse rounded-xl bg-paper" />
        <div className="min-w-0 flex-1 text-[13.5px]">
          {resolved.status === "loading" && <p className="text-muted">Carregando dados da empresa…</p>}
          {resolved.status === "error" && (
            <p className="text-muted">
              Não foi possível carregar esta empresa: {resolved.message}{" "}
              <button type="button" onClick={resolved.retry} className="font-medium text-blue-ink hover:text-blue-ink">
                Tentar de novo
              </button>
            </p>
          )}
          {resolved.status === "missing" && (
            <p className="text-muted">Esta empresa não foi encontrada na fonte de dados. Ela pode ter fechado ou saído do Google.</p>
          )}
          {lead.note && <p className="mt-1 truncate text-ink-soft">Anotação: {lead.note}</p>}
        </div>
        <IconButton
          label="Remover dos leads"
          onClick={() => removeLead(lead.companyId)}
          className="hover:bg-danger/10 hover:text-danger"
        >
          <IconTrash size={18} />
        </IconButton>
      </li>
    );
  }

  const { company, fromSnapshot } = resolved;
  return (
    <li
        
            className="list-in grid grid-cols-[40px_minmax(0,1fr)] gap-x-4 gap-y-4 border-b border-line px-4 py-5 transition-colors duration-200 last:border-b-0 hover:bg-paper/40 sm:px-5 md:grid-cols-[40px_minmax(0,1fr)_200px_auto] md:items-start"
            style={{ ["--d" as string]: `${Math.min(index, 8) * 30}ms` }}
          >
            <span aria-hidden="true" className="row-span-3 flex size-10 items-center justify-center rounded-xl bg-blue text-white shadow-[0_6px_14px_-6px_rgba(31,91,255,0.8)] md:row-span-1">
              <SegmentIcon segment={company.segment} size={19} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-[15px] font-semibold text-ink">{company.name}</h2>
                <SegmentTag>{company.segment}</SegmentTag>
                {fromSnapshot && (
                  <span
                    className="text-[11px] text-muted"
                    title="A empresa não aparece mais na fonte de dados. Exibindo a cópia guardada quando o lead foi salvo."
                  >
                    Cópia salva · fora da fonte
                  </span>
                )}
              </div>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <IconPin size={14} />
                  {company.district ? `${company.district}, ` : ""}
                    {company.city} – {company.state}
                </span>
                {company.phone && (
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <IconPhone size={14} />
                    {company.phone}
                  </span>
                )}
                {!company.hasWebsite && <span className="font-medium text-signal">Sem site</span>}
                <span>Salvo em {dateFormat.format(new Date(lead.savedAt))}</span>
              </p>
              <label className="mt-3 block">
                <span className="sr-only">Anotação de abordagem para {company.name}</span>
                <textarea
                  value={lead.note}
                  onChange={(e) => updateLead(company.id, { note: e.target.value })}
                  rows={2}
                  placeholder="Anote como pretende abordar esta empresa…"
                  className="w-full resize-none rounded-xl border border-line bg-paper/60 px-3 py-2 text-[14px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow,background-color] placeholder:text-muted/80 hover:border-line-strong focus:border-blue focus:bg-surface focus:shadow-[0_0_0_3px_var(--color-blue-tint)] focus-visible:outline-none"
                />
              </label>
            </div>

            <div>
              <label htmlFor={`status-${company.id}`} className="mb-1.5 block text-[12px] text-muted">
                Status
              </label>
              <SelectField
                id={`status-${company.id}`}
                value={lead.status}
                onChange={(e) => updateLead(company.id, { status: e.target.value as LeadStatus })}
              >
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </SelectField>
              <FollowUpPicker lead={lead} name={company.name} />
            </div>

            <div className="flex justify-end md:pt-6">
              <IconButton
                label={`Remover ${company.name} dos leads`}
                onClick={() => removeLead(company.id)}
                className="hover:bg-danger/10 hover:text-danger"
              >
                <IconTrash size={18} />
              </IconButton>
            </div>
          </li>
  );
}
