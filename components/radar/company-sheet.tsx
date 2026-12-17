"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Company } from "./data";
import { IconClock, IconClose, IconGlobe, IconPhone, IconPin, IconStar } from "./icons";
import { useSavedLeads } from "./leads-store";
import { ApproachPanel } from "./approach-panel";
import { SaveLeadButton } from "./save-lead-button";
import { SegmentIcon } from "./segment-icon";
import { cx, DemoBadge, IconButton } from "./ui";
import { opportunityReason, ratingText } from "@/lib/offers";
import { useOfferKind } from "./offer-kind-store";

function Fact({ icon, label, children, wide }: { icon: ReactNode; label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cx("rounded-xl border border-line bg-paper/50 px-3.5 py-3", wide && "col-span-2")}>
      <dt className="flex items-center gap-1.5 text-[11.5px] font-medium text-muted">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 text-[14px] leading-snug text-ink">{children}</dd>
    </div>
  );
}

function SheetBody({ company, onClose, variant }: { company: Company; onClose: () => void; variant: "d" | "m" }) {
  const leads = useSavedLeads();
  const offerKind = useOfferKind();
  const reason = opportunityReason(offerKind, company);
  const lead = leads.find((l) => l.companyId === company.id);
  const [draft, setDraft] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, [company.id]);

  return (
    <>
      <div className="relative px-5 pb-5 pt-5">
        <div className="flex items-start justify-between gap-3">
          <span
            className={cx(
              "flex size-12 shrink-0 items-center justify-center rounded-2xl transition-colors duration-300",
              lead ? "bg-blue text-white shadow-[0_10px_20px_-10px_rgba(31,91,255,0.9)]" : "bg-blue-tint text-blue-ink",
            )}
            aria-hidden="true"
          >
            <SegmentIcon segment={company.segment} size={22} />
          </span>
          <div className="flex items-center gap-1.5">
            {company.source === "demo" && <DemoBadge label="Fictício" />}
            <IconButton label="Fechar ficha" onClick={onClose} ref={closeRef}>
              <IconClose size={18} />
            </IconButton>
          </div>
        </div>
        <h2 className="mt-4 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-ink">{company.name}</h2>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
          <span className="font-medium text-ink-soft">{company.segment}</span>
          <span aria-hidden="true" className="size-0.5 rounded-full bg-muted/60" />
          <span>
            {company.district ? `${company.district}, ` : ""}
            {company.city} – {company.state}
          </span>
          {lead && (
            <>
              <span aria-hidden="true" className="size-0.5 rounded-full bg-muted/60" />
              <span className="pop font-medium text-blue-ink">Lead · {lead.status}</span>
            </>
          )}
        </p>
        {company.flags && (company.flags.closed || company.flags.outsideCity) && (
          <p className="mt-2.5 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-[12.5px] leading-relaxed text-warn">
            {company.flags.closed
              ? `O Google indica que esta empresa está fechada ${company.flags.closed}.`
              : `Pelo endereço, esta empresa parece ficar fora de ${company.city}.`}
          </p>
        )}
      </div>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto border-t border-line px-5 pt-5">
        <dl className="grid grid-cols-2 gap-2">
          <Fact icon={<IconPin size={13} />} label="Endereço" wide>
            {company.address}
            <span className="block text-[12.5px] text-muted">
              {company.city} – {company.state}
            </span>
          </Fact>
          <Fact icon={<IconPhone size={13} />} label="Telefone">
            {company.phone ? (
              <span className="font-mono text-[13px] tabular-nums">{company.phone}</span>
            ) : (
              <span className="text-muted">Não informado</span>
            )}
          </Fact>
          <Fact icon={<IconGlobe size={13} />} label="Site">
            {company.hasWebsite ? "Tem site" : <span className="font-medium text-signal">Sem site</span>}
          </Fact>
          {ratingText(company) && (
            <Fact icon={<IconStar size={13} />} label="No Google">
              {ratingText(company)}
            </Fact>
          )}

          {company.hours && (
            <Fact icon={<IconClock size={13} />} label="Horário" wide>
              <span className="text-[13px]">{company.hours}</span>
            </Fact>
          )}
        </dl>
        {reason && (
          <p className="mt-2 rounded-lg bg-signal/12 px-3 py-2 text-[12.5px] font-medium text-signal">Oportunidade para o que você vende: {reason}</p>
        )}
        {company.sourceUrl && (
          <a
            href={company.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-surface text-[13.5px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-paper"
          >
            <IconPin size={15} className="text-blue-ink" />
            Abrir no Google Maps
          </a>
        )}
        {company.source === "google" && <p className="mt-2 text-center text-[11px] text-muted">Dados: Google Maps</p>}

        <ApproachPanel company={company} draft={draft} onDraft={setDraft} variant={variant} />
      </div>

      <div className="border-t border-line bg-surface p-4">
        <SaveLeadButton company={company} note={draft} className="w-full" />
      </div>
    </>
  );
}
/**
 * Ficha da empresa.
 * mode="panel": painel sobre o mapa (desktop, lg+).
 * mode="sheet": folha inferior (celular/tablet), renderizada fora do mapa
 * para aparecer também quando a lista estiver visível.
 */
export function CompanySheet({
  company,
  onClose,
  mode,
}: {
  company: Company | undefined;
  onClose: () => void;
  mode: "panel" | "sheet";
}) {
  useEffect(() => {
    if (!company) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [company, onClose]);

  if (!company) return null;

  if (mode === "panel") {
    return (
      <aside
        key={`d-${company.id}`}
        aria-label={`Ficha de ${company.name}`}
        className="sheet-side absolute bottom-4 right-4 top-4 z-40 hidden w-[360px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_30px_60px_-24px_rgba(10,16,34,0.45)] lg:flex xl:w-[380px]"
      >
        <SheetBody company={company} onClose={onClose} variant="d" />
      </aside>
    );
  }

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={`Ficha de ${company.name}`}>
      <button type="button" aria-label="Fechar ficha" onClick={onClose} className="absolute inset-0 bg-night/45" />
      <div
        key={`m-${company.id}`}
        className="sheet-up absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col overflow-hidden rounded-t-[22px] bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-20px_50px_-20px_rgba(10,16,34,0.5)]"
      >
        <span aria-hidden="true" className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-line-strong" />
        <SheetBody company={company} onClose={onClose} variant="m" />
      </div>
    </div>
  );
}