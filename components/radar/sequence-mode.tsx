"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { LimitCard } from "@/components/plans/limit-card";
import { aiAllowance } from "@/lib/plans";
import { buildTemplate, TEMPLATE_COUNT } from "@/lib/templates";
import { whatsappLink, whatsappNumber } from "@/lib/whatsapp";
import { requestAiMessage } from "./ai-message";
import type { Company } from "./data";
import { IconArrowLeft, IconCheck, IconClose, IconGlobe, IconMessage, IconPhone, IconPin } from "./icons";
import { dayFromToday, registerContact, saveLead, updateLead } from "./leads-store";
import { saveProfile, useProfile } from "./profile-store";
import { SegmentIcon } from "./segment-icon";
import { isOpportunity, offerInfo, ratingText } from "@/lib/offers";
import { useOfferKind } from "./offer-kind-store";
import { cx } from "./ui";
import { refreshUsage, useUsage } from "./usage-store";

/**
 * Prospecção em sequência: um negócio por vez, com a mensagem pronta.
 * A fila segue a ordem da lista do Radar (nada é reordenado); a pessoa só escolhe filtros.
 * Quem envia é sempre a pessoa, pelo próprio WhatsApp: o Radar não dispara nada.
 */

type Outcome = "enviada" | "salva" | "pulada";

/** Depois de tantas conversas abertas seguidas, lembra de ir com calma (risco de limite no WhatsApp). */
const PACE_WARNING_AT = 25;

export function SequenceMode({
  companies,
  savedIds,
  place,
  onClose,
}: {
  companies: Company[];
  savedIds: Set<string>;
  /** "restaurantes em Florianópolis" */
  place: string;
  onClose: () => void;
}) {
  const offerKind = useOfferKind();
  const offer = offerInfo(offerKind);
  const [onlyOpp, setOnlyOpp] = useState(true);
  const useOpp = onlyOpp && offer.onlyLabel !== null;
  const [onlyMobile, setOnlyMobile] = useState(true);
  const [queue, setQueue] = useState<Company[] | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Fila candidata: mesma ordem da lista, sem quem já é lead nem quem está fechado.
  const candidates = useMemo(
    () =>
      companies.filter(
        (c) =>
          !savedIds.has(c.id) &&
          !c.flags?.closed &&
          (!useOpp || isOpportunity(offerKind, c)) &&
          (!onlyMobile || whatsappNumber(c.phone ?? "")?.mobile === true),
      ),
    [companies, savedIds, useOpp, offerKind, onlyMobile],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Trava a rolagem da página por baixo.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [queue]);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="sequencia-titulo" className="fixed inset-0 z-50 flex flex-col bg-night text-ink">
      {queue ? (
        <Runner queue={queue} onClose={onClose} titleRef={titleRef} />
      ) : (
        <div className="scroll-thin flex-1 overflow-y-auto">
          <TopBar onClose={onClose} />
          <div className="mx-auto max-w-xl px-5 pb-12 pt-6 sm:pt-12">
            <h2 id="sequencia-titulo" ref={titleRef} tabIndex={-1} className="text-[26px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[30px]">
              Prospectar em sequência
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
              Um negócio por vez, com a mensagem pronta. Confira, ajuste se quiser e abra o WhatsApp. O negócio vai para os seus
              leads como <span className="font-medium text-ink">Em conversa</span>, com lembrete para
              chamar de novo em 3 dias, e o próximo aparece.
            </p>

            <fieldset className="mt-8 space-y-2.5">
              <legend className="mb-2.5 text-[13.5px] font-medium text-muted">Quem entra na fila ({place})</legend>
              {offer.onlyLabel && (
                <Toggle checked={onlyOpp} onChange={setOnlyOpp} title={offer.onlyLabel} note={offer.rule} />
              )}
              <Toggle
                checked={onlyMobile}
                onChange={setOnlyMobile}
                title="Só quem tem celular no Google"
                note="Telefone fixo quase nunca tem WhatsApp."
              />
              <p className="px-1 pt-1 text-[12.5px] text-muted">Quem já está nos seus leads ou aparece como fechado fica de fora.</p>
            </fieldset>

            <OfferField />

            <div className="mt-8 rounded-2xl border border-line bg-surface p-5">
              <p className="text-[15px] text-ink-soft">
                <span className="text-[28px] font-semibold tracking-[-0.03em] text-ink tabular-nums">{candidates.length}</span>{" "}
                {candidates.length === 1 ? "negócio na fila" : "negócios na fila"}
              </p>
              {candidates.length === 0 && (
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
                  {useOpp || onlyMobile
                    ? "Ninguém passa nesses filtros. Desmarque um deles ou carregue mais empresas no Radar."
                    : "Todos desta busca já estão nos seus leads. Carregue mais empresas ou troque de segmento."}
                </p>
              )}
              <StartButton count={candidates.length} onStart={() => setQueue(candidates)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StartButton({ count, onStart }: { count: number; onStart: () => void }) {
  const { profile, status } = useProfile();
  const needsOffer = status === "ready" && profile.offer.trim().length < 3;
  return (
    <>
      <button
        type="button"
        onClick={onStart}
        disabled={count === 0 || needsOffer || status !== "ready"}
        className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-blue text-[15.5px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_24px_-12px_rgba(31,91,255,0.9)] transition-[background-color,transform] hover:bg-blue-strong active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
      >
        Começar
      </button>
      {needsOffer && count > 0 && <p className="mt-2 text-center text-[12.5px] text-muted">Conte o que você vende para montar as mensagens.</p>}
    </>
  );
}

function OfferField() {
  const { profile, status } = useProfile();
  const id = useId();
  if (status !== "ready") return null;
  return (
    <div className="mt-8 grid gap-3 sm:grid-cols-2">
      <div>
        <label htmlFor={`${id}-oferta`} className="block text-[13.5px] font-medium text-ink-soft">
          O que você vende
        </label>
        <input
          id={`${id}-oferta`}
          value={profile.offer}
          onChange={(e) => saveProfile({ offer: e.target.value })}
          maxLength={300}
          placeholder="Ex.: sites com cardápio online"
          className="field mt-1.5"
        />
      </div>
      <div>
        <label htmlFor={`${id}-nome`} className="block text-[13.5px] font-medium text-ink-soft">
          Seu nome ou empresa <span className="font-normal text-muted">(opcional)</span>
        </label>
        <input
          id={`${id}-nome`}
          value={profile.sellerName}
          onChange={(e) => saveProfile({ sellerName: e.target.value })}
          maxLength={80}
          placeholder="Ex.: Ana, da Studio Norte"
          className="field mt-1.5"
        />
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, title, note }: { checked: boolean; onChange: (v: boolean) => void; title: string; note: string }) {
  return (
    <label
      className={cx(
        "flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 transition-[border-color,background-color]",
        checked ? "border-blue-bright/70 bg-blue-tint/70" : "border-line-strong hover:bg-paper",
      )}
    >
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[var(--color-blue-bright)]" />
      <span>
        <span className="block text-[14.5px] font-medium text-ink">{title}</span>
        <span className="block text-[12.5px] text-muted">{note}</span>
      </span>
    </label>
  );
}

function TopBar({ onClose, children }: { onClose: () => void; children?: React.ReactNode }) {
  return (
    <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-3 sm:px-5">
      <button
        type="button"
        onClick={onClose}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13.5px] font-medium text-ink-soft transition-colors hover:bg-paper hover:text-ink"
      >
        <IconClose size={17} />
        Sair
      </button>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/* ------------------------------ Sequência ------------------------------ */

function Runner({
  queue,
  onClose,
  titleRef,
}: {
  queue: Company[];
  onClose: () => void;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const { profile } = useProfile();
  const usage = useUsage();
  const [index, setIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [messages, setMessages] = useState<Record<string, { text: string; template: number }>>({});
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiLimit, setAiLimit] = useState<{ message: string; upgrade: boolean } | null>(null);
  const [announce, setAnnounce] = useState("");

  const done = index >= queue.length;
  const company = done ? null : queue[index];
  const counts = Object.values(outcomes).reduce(
    (acc, o) => ({ ...acc, [o]: acc[o] + 1 }),
    { enviada: 0, salva: 0, pulada: 0 } as Record<Outcome, number>,
  );

  // Mensagem pronta já preenchida; os modelos se alternam entre um negócio e outro.
  const template = (c: Company, n: number) => buildTemplate({ company: c, offer: profile.offer, sellerName: profile.sellerName }, n);
  const current = company ? (messages[company.id] ?? { text: template(company, index % TEMPLATE_COUNT), template: index % TEMPLATE_COUNT }) : null;
  const setText = (text: string) => company && current && setMessages((m) => ({ ...m, [company.id]: { ...current, text } }));

  const wa = company ? whatsappNumber(company.phone ?? "") : null;
  const ai = usage.status === "ready" ? aiAllowance(usage.usage) : null;
  const aiLeft = ai ? Math.max(0, ai.limit - ai.used) : null;

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, [index, titleRef]);

  function advance(outcome: Outcome) {
    if (!company) return;
    setOutcomes((o) => ({ ...o, [company.id]: outcome }));
    setAiError(null);
    setAiLimit(null);
    const label = { enviada: "Conversa aberta", salva: "Salvo para depois", pulada: "Pulado" }[outcome];
    setAnnounce(`${label}: ${company.name}.`);
    setIndex((i) => i + 1);
  }

  /** Salva o lead; se ele já foi salvo nesta fila (a pessoa voltou), só atualiza status e mensagem. */
  function record(c: Company, note: string, status: "Em conversa" | "A contatar") {
    const before = outcomes[c.id];
    if (status === "Em conversa") {
      // Abriu o WhatsApp: lead "Em conversa" com retorno em 3 dias.
      if (before !== "enviada") void registerContact(c, note);
      return;
    }
    // Para depois: lembrete para amanhã.
    if (before === "enviada" || before === "salva") void updateLead(c.id, { status, note, followUpOn: dayFromToday(1) });
    else void saveLead(c, note, status, { followUpOn: dayFromToday(1) });
  }

  function openWhatsapp() {
    if (!company || !current || !wa) return;
    window.open(whatsappLink(wa.digits, current.text), "_blank", "noopener,noreferrer");
    record(company, current.text, "Em conversa");
    advance("enviada");
  }

  function saveForLater() {
    if (!company || !current) return;
    record(company, current.text, "A contatar");
    advance("salva");
  }

  function otherTemplate() {
    if (!company || !current) return;
    const n = current.template + 1;
    setMessages((m) => ({ ...m, [company.id]: { text: template(company, n), template: n } }));
  }

  async function writeWithAi() {
    if (!company || !current) return;
    setAiBusy(true);
    setAiError(null);
    setAiLimit(null);
    const result = await requestAiMessage(company, profile);
    setAiBusy(false);
    if (result.ok) {
      setMessages((m) => ({ ...m, [company.id]: { ...current, text: result.message } }));
      refreshUsage();
    } else if ("limit" in result) setAiLimit(result.limit);
    else setAiError(result.error);
  }

  const progress = queue.length ? Math.min(index, queue.length) / queue.length : 1;

  return (
    <>
      <TopBar onClose={onClose}>
        <div className="flex items-center justify-end gap-3 sm:justify-between">
          <p className="hidden text-[13px] text-muted sm:block">
            <span className="text-ink-soft">{counts.enviada}</span> {counts.enviada === 1 ? "conversa aberta" : "conversas abertas"}
            {counts.salva > 0 && <> · {counts.salva} para depois</>}
            {counts.pulada > 0 && <> · {counts.pulada} {counts.pulada === 1 ? "pulado" : "pulados"}</>}
          </p>
          <p className="text-[13px] font-medium text-ink tabular-nums">
            {done ? "Fim da fila" : `${index + 1} de ${queue.length}`}
          </p>
        </div>
      </TopBar>
      <div className="h-1 shrink-0 bg-surface" aria-hidden="true">
        <div className="meter-fill h-full origin-left bg-signal shadow-[0_0_10px_var(--color-signal)]" style={{ transform: `scaleX(${progress})` }} />
      </div>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      <div className="scroll-thin flex-1 overflow-y-auto">
        {done || !company || !current ? (
          <Finished counts={counts} titleRef={titleRef} onClose={onClose} />
        ) : (
          <div key={company.id} className="seq-in mx-auto grid max-w-5xl gap-5 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-8">
            {/* Negócio */}
            <section aria-labelledby="sequencia-titulo" className="rounded-3xl border border-line bg-surface p-5 sm:p-6">
              <div className="flex items-start gap-3.5">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-blue-tint text-blue-ink" aria-hidden="true">
                  <SegmentIcon segment={company.segment} size={22} />
                </span>
                <div className="min-w-0">
                  <h2 id="sequencia-titulo" ref={titleRef} tabIndex={-1} className="text-[22px] font-semibold leading-tight tracking-[-0.025em] text-ink">
                    {company.name}
                  </h2>
                  <p className="mt-1 text-[13.5px] text-muted">
                    {company.segment} · {company.district ? `${company.district}, ` : ""}
                    {company.city}
                  </p>
                </div>
              </div>

              <dl className="mt-5 space-y-3 border-t border-line pt-5 text-[14px]">
                <div className="flex gap-2.5">
                  <dt className="mt-0.5 text-muted">
                    <IconPhone size={16} />
                    <span className="sr-only">Telefone</span>
                  </dt>
                  <dd className="text-ink">
                    {company.phone ? <span className="font-mono text-[13.5px] tabular-nums">{company.phone}</span> : <span className="text-muted">Não informado</span>}
                    {wa && !wa.mobile && <span className="block text-[12.5px] text-warn">Parece fixo: talvez não tenha WhatsApp.</span>}
                  </dd>
                </div>
                <div className="flex gap-2.5">
                  <dt className="mt-0.5 text-muted">
                    <IconGlobe size={16} />
                    <span className="sr-only">Site</span>
                  </dt>
                  <dd>
                    {company.hasWebsite ? <span className="text-ink-soft">Tem site</span> : <span className="font-medium text-signal">Sem site</span>}
                    {ratingText(company) && <span className="block text-[12.5px] text-muted">{ratingText(company)}</span>}
                  </dd>
                </div>
                <div className="flex gap-2.5">
                  <dt className="mt-0.5 text-muted">
                    <IconPin size={16} />
                    <span className="sr-only">Endereço</span>
                  </dt>
                  <dd className="text-ink-soft">{company.address}</dd>
                </div>
              </dl>

              {company.sourceUrl && (
                <a
                  href={company.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-surface text-[13.5px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-paper"
                >
                  <IconPin size={15} className="text-blue-ink" />
                  Ver no Google Maps
                </a>
              )}
              {company.source === "google" && <p className="mt-2 text-center text-[11px] text-muted">Dados: Google Maps</p>}
            </section>

            {/* Mensagem e ações */}
            <section aria-label="Mensagem" className="flex flex-col">
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor="sequencia-mensagem" className="text-[14px] font-semibold text-ink">
                  Mensagem
                </label>
                <span className="text-[12px] text-muted">
                  {aiLeft !== null ? `IA: ${aiLeft} ${aiLeft === 1 ? "restante" : "restantes"}` : ""}
                </span>
              </div>
              <textarea
                id="sequencia-mensagem"
                value={current.text}
                onChange={(e) => setText(e.target.value)}
                rows={9}
                aria-busy={aiBusy}
                className={cx(
                  "mt-2 w-full flex-1 resize-y rounded-2xl border border-line-strong bg-surface px-4 py-3.5 text-[14.5px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow,opacity] hover:border-[#3d5199] focus:border-blue-bright focus:shadow-[0_0_0_3px_rgba(111,151,255,0.35)]",
                  aiBusy && "opacity-50",
                )}
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={otherTemplate}
                  className="inline-flex h-9 items-center rounded-lg border border-line px-3 text-[13px] font-medium text-ink-soft transition-colors hover:border-line-strong hover:bg-paper hover:text-ink"
                >
                  Outra versão pronta
                </button>
                <button
                  type="button"
                  onClick={writeWithAi}
                  disabled={aiBusy || aiLeft === 0}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-medium text-ink-soft transition-colors hover:border-line-strong hover:bg-paper hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <IconMessage size={15} className={aiBusy ? "animate-pulse" : undefined} />
                  {aiBusy ? "Escrevendo…" : "Escrever com IA"}
                </button>
              </div>
              {aiError && (
                <p role="alert" className="mt-2 text-[12.5px] text-danger">
                  {aiError}
                </p>
              )}
              {aiLimit && <LimitCard className="mt-3" message={aiLimit.message} upgrade={aiLimit.upgrade} />}

              {counts.enviada >= PACE_WARNING_AT && (
                <p className="mt-4 rounded-xl border border-warn/40 bg-warn/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-warn">
                  Vá com calma: muitas mensagens seguidas para números que não têm o seu salvo podem fazer o WhatsApp limitar o seu
                  número. Faça pausas e personalize as mensagens.
                </p>
              )}

              <div className="mt-5 grid gap-2">
                {wa ? (
                  <button
                    type="button"
                    onClick={openWhatsapp}
                    disabled={!current.text.trim()}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-whatsapp text-[15.5px] font-semibold text-white transition-[background-color,transform] hover:bg-whatsapp-strong active:scale-[0.99] disabled:opacity-50"
                  >
                    Abrir no WhatsApp e seguir
                  </button>
                ) : (
                  <p className="rounded-xl border border-line px-3.5 py-2.5 text-[13px] text-muted">
                    Sem telefone no Google: salve para depois e procure outro canal.
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={saveForLater}
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-line-strong text-[14px] font-medium text-ink transition-colors hover:bg-paper"
                  >
                    Salvar para depois
                  </button>
                  <button
                    type="button"
                    onClick={() => advance("pulada")}
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-line-strong text-[14px] font-medium text-ink transition-colors hover:bg-paper"
                  >
                    Pular
                  </button>
                </div>
                {index > 0 && (
                  <button
                    type="button"
                    onClick={() => setIndex((i) => Math.max(0, i - 1))}
                    className="mx-auto mt-1 inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-muted transition-colors hover:text-ink"
                  >
                    <IconArrowLeft size={15} />
                    Voltar ao anterior
                  </button>
                )}
              </div>
              <p className="mt-3 text-[12px] leading-relaxed text-muted">
                O WhatsApp abre numa nova aba com o texto pronto; quem envia é você. Esta tela já mostra o próximo.
              </p>
            </section>
          </div>
        )}
      </div>
    </>
  );
}

function Finished({
  counts,
  titleRef,
  onClose,
}: {
  counts: Record<Outcome, number>;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
  onClose: () => void;
}) {
  return (
    <div className="seq-in mx-auto flex max-w-md flex-col items-center px-5 py-16 text-center sm:py-24">
      <span className="grid size-14 place-items-center rounded-full bg-blue text-white shadow-[0_12px_30px_-10px_rgba(31,91,255,0.9)]">
        <IconCheck size={28} strokeWidth={2.2} />
      </span>
      <h2 id="sequencia-titulo" ref={titleRef} tabIndex={-1} className="mt-6 text-[24px] font-semibold tracking-[-0.03em] text-ink">
        Fila concluída
      </h2>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">
        {counts.enviada} {counts.enviada === 1 ? "conversa aberta" : "conversas abertas"}, {counts.salva} para depois e {counts.pulada}{" "}
        {counts.pulada === 1 ? "pulado" : "pulados"}. Acompanhe as respostas no quadro de leads.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/leads" className="inline-flex h-11 items-center justify-center rounded-xl bg-blue px-5 text-[15px] font-semibold text-white hover:bg-blue-strong">
          Ver meus leads
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-11 items-center justify-center rounded-xl border border-line-strong px-5 text-[15px] font-semibold text-ink hover:bg-paper"
        >
          Voltar ao Radar
        </button>
      </div>
    </div>
  );
}
