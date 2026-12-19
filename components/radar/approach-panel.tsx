"use client";

import { useState } from "react";
import { LimitCard } from "@/components/plans/limit-card";
import { aiAllowance } from "@/lib/plans";
import { useReadyMessage } from "@/components/messages/ready-message";
import { whatsappLink, whatsappNumber } from "@/lib/whatsapp";
import { requestAiMessage } from "./ai-message";
import type { Company } from "./data";
import { IconCheck, IconMessage } from "./icons";
import { registerContact, updateLead, useSavedLeads } from "./leads-store";
import { saveProfile, useProfile } from "./profile-store";
import { cx } from "./ui";
import { refreshUsage, useUsage } from "./usage-store";

/**
 * Abordagem na ficha da empresa: o usuário diz o que vende (uma vez, fica no perfil) e escolhe
 * entre a mensagem escrita pela IA (conta no plano) ou uma mensagem pronta (sem custo, sem limite).
 * Depois copia ou abre o WhatsApp com o texto pronto. O envio é sempre feito pela própria pessoa.
 */

const inputClass =
  "h-10 w-full rounded-xl border border-line bg-surface px-3 text-[14px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-muted hover:border-line-strong focus:border-blue focus:shadow-[0_0_0_4px_var(--color-blue-tint)]";

type Source = { kind: "ia" } | { kind: "pronta"; index: number } | null;

export function ApproachPanel({
  company,
  draft,
  onDraft,
  variant,
}: {
  company: Company;
  /** texto quando a empresa ainda não é lead */
  draft: string;
  onDraft: (v: string) => void;
  variant: "d" | "m";
}) {
  const { profile, status: profileStatus } = useProfile();
  const usage = useUsage();
  const readyMessage = useReadyMessage();
  const leads = useSavedLeads();
  const lead = leads.find((l) => l.companyId === company.id);
  const message = lead ? lead.note : draft;
  const setMessage = (v: string) => (lead ? updateLead(company.id, { note: v }) : onDraft(v));

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState<{ message: string; upgrade: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [editingOffer, setEditingOffer] = useState(false);
  const [source, setSource] = useState<Source>(null);

  const needsOffer = profileStatus === "ready" && profile.offer.trim().length < 3;
  const showOfferFields = needsOffer || editingOffer;
  const wa = company.phone ? whatsappNumber(company.phone) : null;
  const ai = usage.status === "ready" ? aiAllowance(usage.usage) : null;
  const aiLeft = ai ? Math.max(0, ai.limit - ai.used) : null;

  async function generate() {
    setBusy(true);
    setError(null);
    setLimit(null);
    const result = await requestAiMessage(company, profile);
    setBusy(false);
    if (result.ok) {
      setMessage(result.message);
      setSource({ kind: "ia" });
      setEditingOffer(false);
      refreshUsage();
    } else if ("limit" in result) setLimit(result.limit);
    else setError(result.error);
  }

  function applyTemplate() {
    const index = source?.kind === "pronta" ? source.index + 1 : 0;
    setMessage(readyMessage(company, profile, index));
    setSource({ kind: "pronta", index });
    setError(null);
    setLimit(null);
    setEditingOffer(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Não foi possível copiar. Selecione o texto e copie manualmente.");
    }
  }

  function openWhatsapp() {
    if (!wa) return;
    // Guarda a empresa como lead "Em conversa", com a mensagem e o lembrete de retorno em 3 dias.
    void registerContact(company, lead ? undefined : message);
    window.open(whatsappLink(wa.digits, message), "_blank", "noopener,noreferrer");
  }

  const id = `abordagem-${variant}-${company.id}`;
  const blocked = busy || needsOffer || profileStatus !== "ready";

  return (
    <section aria-labelledby={`${id}-titulo`} className="pb-5 pt-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={`${id}-titulo`} className="text-[13px] font-semibold text-ink">
          Primeira mensagem
        </h3>
        {!showOfferFields && profile.offer && (
          <button
            type="button"
            onClick={() => setEditingOffer(true)}
            className="min-w-0 truncate text-[12px] text-muted transition-colors hover:text-ink"
            title="Alterar o que você vende"
          >
            Oferta: <span className="font-medium text-ink-soft">{profile.offer}</span>
          </button>
        )}
      </div>

      {showOfferFields && (
        <div className="mt-3 space-y-2.5 rounded-xl border border-line bg-paper/60 p-3">
          <div>
            <label htmlFor={`${id}-oferta`} className="mb-1 block text-[12.5px] font-medium text-ink-soft">
              O que você vende
            </label>
            <input
              id={`${id}-oferta`}
              value={profile.offer}
              onChange={(e) => saveProfile({ offer: e.target.value })}
              maxLength={300}
              placeholder="Ex.: sites com cardápio online e agendamento"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`${id}-nome`} className="mb-1 block text-[12.5px] font-medium text-ink-soft">
              Seu nome ou empresa <span className="font-normal text-muted">(opcional, para assinar)</span>
            </label>
            <input
              id={`${id}-nome`}
              value={profile.sellerName}
              onChange={(e) => saveProfile({ sellerName: e.target.value })}
              maxLength={80}
              placeholder="Ex.: Ana, da Studio Norte"
              className={inputClass}
            />
          </div>
          <p className="text-[11.5px] text-muted">Fica salvo na sua conta e vale para todas as empresas.</p>
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={generate}
          disabled={blocked}
          className={cx(
            "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-2 text-[13.5px] font-semibold transition-[background-color,opacity,transform] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
            source?.kind === "ia"
              ? "border border-line bg-surface text-ink hover:border-line-strong hover:bg-paper"
              : "bg-blue text-white hover:bg-blue-strong",
          )}
        >
          <IconMessage size={16} className={busy ? "animate-pulse" : undefined} />
          {busy ? "Escrevendo…" : source?.kind === "ia" ? "Outra com IA" : "Escrever com IA"}
        </button>
        <button
          type="button"
          onClick={applyTemplate}
          disabled={needsOffer || profileStatus !== "ready"}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-2 text-[13.5px] font-medium text-ink transition-[background-color,border-color,transform] hover:border-line-strong hover:bg-paper active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {source?.kind === "pronta" ? "Outra versão" : "Usar mensagem pronta"}
        </button>
      </div>
      <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
        {needsOffer
          ? "Conte o que você vende para liberar as mensagens."
          : aiLeft !== null && ai
            ? `IA: ${aiLeft} ${aiLeft === 1 ? "restante" : "restantes"}${ai.period === "mes" ? " neste mês" : " no plano grátis"}. Mensagens prontas não têm limite.`
            : "Mensagens prontas não têm limite."}
      </p>

      {limit && (
        <LimitCard
          className="mt-3"
          message={limit.message}
          upgrade={limit.upgrade}
          extra={
            <button
              type="button"
              onClick={applyTemplate}
              className="inline-flex h-9 items-center rounded-[10px] border border-line bg-surface px-3 text-[13px] font-medium text-ink transition-colors hover:bg-paper"
            >
              Usar mensagem pronta
            </button>
          }
        />
      )}

      <label htmlFor={id} className="sr-only">
        Mensagem para {company.name}
      </label>
      <textarea
        id={id}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={message ? 8 : 3}
        aria-busy={busy}
        placeholder="A mensagem aparece aqui. Você também pode escrever a sua."
        className={cx(
          "mt-2.5 w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-3 text-[14px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow,opacity] placeholder:text-muted hover:border-line-strong focus:border-blue focus:shadow-[0_0_0_4px_var(--color-blue-tint)]",
          busy && "opacity-50",
        )}
      />

      {error && (
        <p role="alert" className="mt-2 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[12.5px] leading-relaxed text-danger">
          {error}
        </p>
      )}

      {message && (
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={copy}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface text-[13.5px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-paper"
          >
            {copied ? <IconCheck size={15} className="text-blue-ink" /> : null}
            {copied ? "Copiada" : "Copiar"}
          </button>
          <button
            type="button"
            onClick={openWhatsapp}
            disabled={!wa}
            title={wa ? undefined : "Esta empresa não tem telefone no Google"}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-whatsapp text-[13.5px] font-semibold text-white transition-colors hover:bg-whatsapp-strong disabled:cursor-not-allowed disabled:opacity-45"
          >
            Abrir no WhatsApp
          </button>
        </div>
      )}

      <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
        {wa && !wa.mobile && message ? "O telefone do Google parece fixo: talvez não tenha WhatsApp. " : ""}
        {!wa && message ? "Sem telefone no Google: copie a mensagem e use outro canal. " : ""}
        {lead ? "A mensagem fica salva na anotação do lead." : "Ao abrir o WhatsApp, a empresa vai para os seus leads com um lembrete de retorno em 3 dias."}
      </p>
    </section>
  );
}
