"use client";

import { useId, useState } from "react";
import { buildFollowUp, buildTemplate } from "@/lib/templates";
import { whatsappLink, whatsappNumber } from "@/lib/whatsapp";
import type { Company } from "./data";
import { IconClock } from "./icons";
import { useLeadCompany } from "./lead-company";
import {
  dayFromToday,
  daysUntil,
  dueLeads,
  FINAL_STATUSES,
  registerContact,
  setFollowUp,
  updateLead,
  type LeadCompanySnapshot,
  type SavedLead,
} from "./leads-store";
import { useProfile } from "./profile-store";
import { cx, SegmentTag } from "./ui";

const shortDate = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "short" });

function parseDay(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "hoje", "amanhã", "atrasado há 2 dias", "em 5 dias", "seg., 22 de dez." */
export function describeDay(day: string) {
  const n = daysUntil(day);
  if (n === 0) return "hoje";
  if (n === 1) return "amanhã";
  if (n < 0) return n === -1 ? "atrasado há 1 dia" : `atrasado há ${-n} dias`;
  if (n <= 6) return `em ${n} dias`;
  return shortDate.format(parseDay(day));
}

function sinceContact(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "hoje" : days === 1 ? "ontem" : `há ${days} dias`;
}

/* ------------------------------ Para hoje ------------------------------ */

/** Quem a pessoa combinou de chamar hoje (ou já passou do dia), com a mensagem de retorno pronta. */
export function FollowUpToday({ leads }: { leads: SavedLead[] }) {
  const due = dueLeads(leads);
  const upcoming = leads
    .filter((l) => l.followUpOn && !FINAL_STATUSES.includes(l.status) && !due.includes(l))
    .sort((a, b) => a.followUpOn!.localeCompare(b.followUpOn!));
  if (due.length === 0 && upcoming.length === 0) return null;

  return (
    <section aria-labelledby="para-hoje-titulo" className="mb-6 rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 pb-3 pt-4 sm:px-5">
        <h2 id="para-hoje-titulo" className="flex items-center gap-2 text-[16px] font-semibold tracking-[-0.01em] text-ink">
          <IconClock size={17} className="text-signal" />
          Para hoje
          <span className="rounded-md bg-signal/15 px-1.5 py-0.5 font-mono text-[12px] font-semibold tabular-nums text-signal">{due.length}</span>
        </h2>
        <p className="text-[12.5px] text-muted">
          {upcoming.length > 0
            ? `Próximo retorno: ${describeDay(upcoming[0].followUpOn!)} · ${upcoming.length} ${upcoming.length === 1 ? "agendado" : "agendados"}`
            : "Nenhum outro retorno agendado"}
        </p>
      </div>
      {due.length === 0 ? (
        <p className="border-t border-line px-4 py-4 text-[13.5px] text-ink-soft sm:px-5">Nada para hoje. Os próximos aparecem aqui no dia.</p>
      ) : (
        <ul>
          {due.map((lead) => (
            <DueItem key={lead.companyId} lead={lead} />
          ))}
        </ul>
      )}
    </section>
  );
}

function DueItem({ lead }: { lead: SavedLead }) {
  const resolved = useLeadCompany(lead);
  const company = resolved.status === "ready" ? resolved.company : null;
  return (
    <li className="border-t border-line px-4 py-4 sm:px-5">
      {company ? (
        <DueBody lead={lead} company={company} />
      ) : (
        <p className="text-[13.5px] text-muted">
          {resolved.status === "loading" ? "Carregando dados da empresa…" : "Não foi possível carregar esta empresa."}{" "}
          <button type="button" onClick={() => setFollowUp(lead.companyId, null)} className="font-medium text-blue-ink hover:underline">
            Tirar o lembrete
          </button>
        </p>
      )}
    </li>
  );
}

function DueBody({ lead, company }: { lead: SavedLead; company: Company | LeadCompanySnapshot }) {
  const { profile } = useProfile();
  const id = useId();
  const contacts = lead.contacts ?? 0;
  const [variant, setVariant] = useState(0);
  const [edited, setEdited] = useState<string | null>(null);
  const input = { company, offer: profile.offer, sellerName: profile.sellerName };
  // Nunca chamou (salvo para depois): primeira mensagem. Já chamou: mensagem de retorno.
  const suggested = contacts === 0 ? lead.note.trim() || buildTemplate(input, variant) : buildFollowUp(input, contacts, variant + contacts - 1);
  const text = edited ?? suggested;
  const wa = company.phone ? whatsappNumber(company.phone) : null;
  const day = lead.followUpOn!;
  const late = daysUntil(day) < 0;

  function call() {
    if (!wa) return;
    window.open(whatsappLink(wa.digits, text), "_blank", "noopener,noreferrer");
    void registerContact(company);
  }

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-[15px] font-semibold text-ink">{company.name}</h3>
          <SegmentTag>{lead.status}</SegmentTag>
        </div>
        <p className={cx("mt-1 text-[13px] font-medium", late ? "text-warn" : "text-signal")}>
          {late ? `Retorno ${describeDay(day)}` : "Retorno para hoje"}
        </p>
        <p className="mt-0.5 text-[12.5px] text-muted">
          {contacts === 0
            ? "Ainda não chamou no WhatsApp."
            : `${contacts}º contato feito ${lead.lastContactAt ? sinceContact(lead.lastContactAt) : ""}`.trim()}
          {company.phone ? "" : " · Sem telefone no Google."}
        </p>
      </div>

      <div className="min-w-0">
        <label htmlFor={`${id}-msg`} className="sr-only">
          Mensagem para {company.name}
        </label>
        <textarea
          id={`${id}-msg`}
          value={text}
          onChange={(e) => setEdited(e.target.value)}
          rows={3}
          className="w-full resize-y rounded-xl border border-line bg-paper/60 px-3 py-2 text-[13.5px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow] hover:border-line-strong focus:border-blue-bright focus:shadow-[0_0_0_3px_rgba(111,151,255,0.3)]"
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {wa && (
            <button
              type="button"
              onClick={call}
              className="inline-flex h-9 items-center rounded-lg bg-whatsapp px-3.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-whatsapp-strong"
            >
              {contacts === 0 ? "Chamar no WhatsApp" : "Chamar de novo"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEdited(null);
              setVariant((v) => v + 1);
            }}
            className="inline-flex h-9 items-center rounded-lg border border-line px-3 text-[13px] font-medium text-ink-soft hover:border-line-strong hover:text-ink"
          >
            Outra versão
          </button>
          <PostponeSelect companyId={company.id} />
          <button
            type="button"
            onClick={() => updateLead(company.id, { status: "Sem interesse" })}
            className="inline-flex h-9 items-center rounded-lg px-2.5 text-[13px] text-muted hover:text-ink"
          >
            Sem interesse
          </button>
        </div>
      </div>
    </div>
  );
}

function PostponeSelect({ companyId }: { companyId: string }) {
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="sr-only">
        Adiar o retorno
      </label>
      <select
        id={id}
        value=""
        onChange={(e) => e.target.value && setFollowUp(companyId, dayFromToday(Number(e.target.value)))}
        className="h-9 cursor-pointer rounded-lg border border-line bg-surface px-2.5 text-[13px] font-medium text-ink-soft outline-none hover:border-line-strong focus:border-blue-bright"
      >
        <option value="">Adiar…</option>
        <option value="1">Para amanhã</option>
        <option value="3">Em 3 dias</option>
        <option value="7">Em 1 semana</option>
        <option value="14">Em 2 semanas</option>
      </select>
    </>
  );
}

/* ------------------------------ Em cada lead ------------------------------ */

/** Campo "Próximo contato" da lista de leads. */
export function FollowUpPicker({ lead, name }: { lead: SavedLead; name: string }) {
  const id = useId();
  const done = FINAL_STATUSES.includes(lead.status);
  return (
    <div className="mt-3">
      <label htmlFor={id} className="mb-1.5 block text-[12px] text-muted">
        Próximo contato
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="date"
          value={lead.followUpOn ?? ""}
          disabled={done}
          onChange={(e) => setFollowUp(lead.companyId, e.target.value || null)}
          aria-describedby={`${id}-nota`}
          aria-label={`Próximo contato com ${name}`}
          className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-[13px] text-ink outline-none [color-scheme:dark] hover:border-line-strong focus:border-blue-bright disabled:opacity-50"
        />
        {lead.followUpOn && !done && (
          <button type="button" onClick={() => setFollowUp(lead.companyId, null)} className="shrink-0 text-[12px] text-muted hover:text-ink">
            Limpar
          </button>
        )}
      </div>
      <p id={`${id}-nota`} className={cx("mt-1 text-[12px]", lead.followUpOn && daysUntil(lead.followUpOn) < 0 ? "text-warn" : "text-muted")}>
        {done ? "Sem retorno: lead encerrado." : lead.followUpOn ? `Retorno ${describeDay(lead.followUpOn)}` : "Sem lembrete"}
      </p>
    </div>
  );
}

/** Selo do quadro: "Retorno hoje", "Atrasado", "Retorno em 3 dias". */
export function FollowUpBadge({ lead }: { lead: SavedLead }) {
  if (!lead.followUpOn || FINAL_STATUSES.includes(lead.status)) return null;
  const n = daysUntil(lead.followUpOn);
  return (
    <p
      className={cx(
        "mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium",
        n < 0 ? "text-warn" : n === 0 ? "text-signal" : "text-muted",
      )}
    >
      <IconClock size={13} />
      {n < 0 ? "Retorno atrasado" : n === 0 ? "Retorno hoje" : `Retorno ${describeDay(lead.followUpOn)}`}
    </p>
  );
}
