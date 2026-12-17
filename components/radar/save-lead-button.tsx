"use client";

import type { Company } from "./data";
import { IconBookmark, IconCheck } from "./icons";
import { saveLead, removeLead, useSavedLeads } from "./leads-store";
import { cx } from "./ui";

/** Ação de salvar/remover uma empresa dos leads (estado compartilhado em todo o painel). */
export function SaveLeadButton({
  company,
  note,
  compact = false,
  className,
}: {
  company: Company;
  note?: string;
  compact?: boolean;
  className?: string;
}) {
  const companyId = company.id;
  const leads = useSavedLeads();
  const saved = leads.some((l) => l.companyId === companyId);

  if (compact) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (saved) removeLead(companyId);
          else saveLead(company, note);
        }}
        aria-pressed={saved}
        aria-label={saved ? "Remover dos leads salvos" : "Salvar como lead"}
        title={saved ? "Remover dos leads salvos" : "Salvar como lead"}
        className={cx(
          "flex size-9 shrink-0 items-center justify-center rounded-[10px] transition-[background-color,color,transform,box-shadow] duration-200 active:scale-90",
          saved ? "bg-blue text-white shadow-[0_6px_14px_-6px_rgba(31,91,255,0.8)]" : "text-muted hover:bg-blue-tint hover:text-blue-ink",
          className,
        )}
      >
        <span key={saved ? "s" : "n"} className={saved ? "pop" : undefined}>
          {saved ? <IconCheck size={16} /> : <IconBookmark size={16} />}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => (saved ? removeLead(companyId) : saveLead(company, note))}
      aria-pressed={saved}
      className={cx(
        "group inline-flex h-11 items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-semibold transition-[background-color,border-color,color,transform,box-shadow] duration-200 active:scale-[0.98]",
        saved
          ? "border border-blue/30 bg-blue-tint text-blue-ink hover:border-blue/50"
          : "bg-blue text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_8px_20px_-10px_rgba(31,91,255,0.9)] hover:bg-blue-strong",
        className,
      )}
    >
      {saved ? (
        <>
          <IconCheck size={18} className="pop" />
          <span>Salvo nos leads</span>
          <span className="sr-only">. Clique para remover.</span>
        </>
      ) : (
        <>
          <IconBookmark size={18} />
          Salvar como lead
        </>
      )}
    </button>
  );
}
