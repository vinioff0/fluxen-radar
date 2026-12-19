"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LimitCard } from "@/components/plans/limit-card";
import { IconCheck, IconMessage, IconPlus, IconTrash } from "@/components/radar/icons";
import { setOfferKind, useOfferKind } from "@/components/radar/offer-kind-store";
import { useProfile } from "@/components/radar/profile-store";
import { Button, cx, FieldLabel, SelectField } from "@/components/radar/ui";
import { useUsage } from "@/components/radar/usage-store";
import {
  CHANNELS,
  channelLabel,
  libraryFor,
  renderTemplate,
  sampleFor,
  TONES,
  VARIABLES,
  type Channel,
  type MessageTemplate,
  type Tone,
} from "@/lib/message-templates";
import { OFFERS, offerInfo, type OfferKind } from "@/lib/offers";
import { MAX_TEMPLATES } from "@/lib/plans";
import { deleteTemplate, saveTemplate, setDefaultTemplate, useTemplates } from "./templates-store";

/**
 * Página Mensagens: os modelos que o Radar usa na primeira mensagem.
 * Escolha um da biblioteca, ajuste do seu jeito ou peça para a IA escrever.
 * A IA conta no plano (grátis: 2 modelos) e o limite é conferido no servidor (/api/modelos/gerar);
 * os modelos salvos (grátis: até 2) são conferidos no banco.
 */

type Draft = {
  /** id do modelo salvo que está sendo editado; undefined = novo (ainda não salvo) */
  id?: string;
  /** veio da biblioteca: salvar cria uma cópia sua */
  fromLibrary?: boolean;
  name: string;
  channel: Channel;
  offer: OfferKind;
  body: string;
};

const inputClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[14px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-muted hover:border-line-strong focus:border-blue focus:shadow-[0_0_0_4px_var(--color-blue-tint)]";

function draftOf(t: MessageTemplate): Draft {
  return { id: t.library ? undefined : t.id, fromLibrary: t.library, name: t.name, channel: t.channel, offer: t.offer, body: t.body };
}

export function MessagesView() {
  const offerKind = useOfferKind();
  const templates = useTemplates();
  const usage = useUsage();
  const own = templates.status === "ready" ? templates.items : [];
  const ownHere = own.filter((t) => t.offer === offerKind);
  const library = libraryFor(offerKind);

  const [selected, setSelected] = useState<string>(library[0].id);
  const [draft, setDraft] = useState<Draft>(() => draftOf(library[0]));

  const planId = usage.status === "ready" ? usage.usage.planId : null;
  const maxOwn = planId ? MAX_TEMPLATES[planId] : null;

  function pick(t: MessageTemplate) {
    setSelected(t.id);
    setDraft(draftOf(t));
  }

  function changeOffer(kind: OfferKind) {
    setOfferKind(kind);
    const first = libraryFor(kind)[0];
    setSelected(first.id);
    setDraft(draftOf(first));
  }

  function newTemplate() {
    setSelected("novo");
    setDraft({ name: "Meu modelo", channel: "whatsapp", offer: offerKind, body: "" });
  }

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <header className="flex h-16 items-center border-b border-line bg-surface px-4 sm:px-6">
        <h1 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Mensagens</h1>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <p className="max-w-[62ch] text-[15px] leading-relaxed text-ink-soft">
          Os modelos que o Radar usa na primeira mensagem. Escolha um, ajuste do seu jeito ou peça para a IA escrever.
          Cada empresa recebe o texto com o nome, o bairro e o que os dados do Google mostram sobre ela.
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
          {/* Lista de modelos */}
          <section aria-label="Modelos" className="self-start rounded-2xl border border-line bg-surface lg:sticky lg:top-6">
            <div className="border-b border-line p-4">
              <FieldLabel htmlFor="mostrar-oferta">Mostrar modelos para</FieldLabel>
              <SelectField id="mostrar-oferta" value={offerKind} onChange={(e) => changeOffer(e.target.value as OfferKind)}>
                {OFFERS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            </div>

            <div className="scroll-thin max-h-[32rem] overflow-y-auto pb-2">
              <div className="flex items-center justify-between gap-2 px-4 pb-1.5 pt-4">
                <h2 className="text-[13px] font-semibold text-ink">
                  Seus modelos
                  {maxOwn !== null && templates.status === "ready" && (
                    <span className="ml-1.5 font-normal text-muted">
                      {own.length} de {maxOwn}
                    </span>
                  )}
                </h2>
                <button
                  type="button"
                  onClick={newTemplate}
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[12.5px] font-medium text-blue-ink transition-colors hover:bg-blue-tint"
                >
                  <IconPlus size={14} />
                  Novo
                </button>
              </div>
              {templates.status === "loading" || templates.status === "idle" ? (
                <p className="px-4 py-2 text-[13px] text-muted">Carregando…</p>
              ) : ownHere.length === 0 ? (
                <p className="px-4 py-2 text-[13px] leading-relaxed text-muted">
                  Nenhum modelo seu para {offerInfo(offerKind).short.toLowerCase()}. Ajuste um da biblioteca e salve, ou gere com IA.
                </p>
              ) : (
                <ul>
                  {ownHere.map((t) => (
                    <TemplateItem key={t.id} t={t} active={selected === t.id} onPick={() => pick(t)} />
                  ))}
                </ul>
              )}

              <h2 className="px-4 pb-1.5 pt-5 text-[13px] font-semibold text-ink">Biblioteca do Fluxen</h2>
              <ul>
                {library.map((t) => (
                  <TemplateItem
                    key={t.id}
                    t={{ ...t, isDefault: t.isDefault && !ownHere.some((x) => x.isDefault) }}
                    active={selected === t.id}
                    onPick={() => pick(t)}
                  />
                ))}
              </ul>
            </div>
          </section>

          <div className="min-w-0 space-y-6">
            <AiGenerator
              offerKind={offerKind}
              onResult={(body, channel) => {
                setSelected("novo");
                setDraft({ name: `${offerInfo(offerKind).short}: modelo da IA`, channel, offer: offerKind, body });
              }}
            />
            <Editor
              selected={selected}
              draft={draft}
              onDraft={setDraft}
              ownTemplate={own.find((t) => t.id === draft.id)}
              canSave={templates.status === "ready"}
              onSaved={(t) => setSelected(t.id)}
              onDeleted={() => {
                setSelected(library[0].id);
                setDraft(draftOf(library[0]));
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function TemplateItem({ t, active, onPick }: { t: MessageTemplate; active: boolean; onPick: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        aria-current={active ? "true" : undefined}
        className={cx(
          "block w-full border-l-2 px-4 py-3 text-left transition-colors",
          active ? "border-blue bg-blue-tint/60" : "border-transparent hover:bg-paper",
        )}
      >
        <span className={cx("block text-[14px] font-medium", active ? "text-blue-ink" : "text-ink")}>{t.name}</span>
        <span className="mt-1.5 flex flex-wrap gap-1.5">
          <span className="rounded-full border border-line px-2 py-0.5 text-[11.5px] text-ink-soft">{channelLabel(t.channel)}</span>
          {t.isDefault && (
            <span className="rounded-full bg-blue-tint px-2 py-0.5 text-[11.5px] font-medium text-blue-ink">Padrão</span>
          )}
        </span>
      </button>
    </li>
  );
}

/* ----------------------------- Gerar com IA ----------------------------- */

type Allowance = { limite: number; periodo: "total" | "mes"; restantes: number };

function AiGenerator({ offerKind, onResult }: { offerKind: OfferKind; onResult: (body: string, channel: Channel) => void }) {
  const { profile } = useProfile();
  const [offer, setOffer] = useState<OfferKind>(offerKind);
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [tone, setTone] = useState<Tone>("amigavel");
  const [differential, setDifferential] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState<{ message: string; upgrade: boolean } | null>(null);
  const [allowance, setAllowance] = useState<Allowance | null>(null);
  const ids = useId();

  // Acompanha a oferta escolhida na lista ao lado.
  const [lastKind, setLastKind] = useState(offerKind);
  if (lastKind !== offerKind) {
    setLastKind(offerKind);
    setOffer(offerKind);
  }

  useEffect(() => {
    let alive = true;
    fetch("/api/modelos/gerar", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Allowance>) : null))
      .then((a) => alive && a && setAllowance(a))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  async function generate() {
    setBusy(true);
    setError(null);
    setLimit(null);
    try {
      const res = await fetch("/api/modelos/gerar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ offerKind: offer, channel, tone, differential, offer: profile.offer }),
      });
      const body = (await res.json().catch(() => null)) as { modelo?: string; erro?: string; upgrade?: boolean; restantes?: number } | null;
      if (res.status === 402) {
        setLimit({ message: body?.erro ?? "Você chegou ao limite de modelos com IA do seu plano.", upgrade: body?.upgrade === true });
        setAllowance((a) => (a ? { ...a, restantes: 0 } : a));
      } else if (!res.ok || !body?.modelo) {
        setError(body?.erro ?? "Não foi possível gerar o modelo.");
      } else {
        onResult(body.modelo, channel);
        if (typeof body.restantes === "number") {
          const left = body.restantes;
          setAllowance((a) => (a ? { ...a, restantes: left } : a));
        }
      }
    } catch {
      setError("Não foi possível gerar o modelo. Confira sua conexão.");
    } finally {
      setBusy(false);
    }
  }

  const out = allowance?.restantes === 0;

  return (
    <section aria-labelledby={`${ids}-t`} className="@container rounded-2xl border border-blue/30 bg-blue-tint/40 p-4 sm:p-5">
      <h2 id={`${ids}-t`} className="flex items-center gap-2 text-[15px] font-semibold text-ink">
        <IconMessage size={17} className="text-blue-ink" />
        Gerar com IA
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
        Diga o que vende e o tom. A IA escreve um modelo curto com as variáveis, sem número inventado nem urgência falsa. Você
        confere antes de salvar.
      </p>

      <div className="mt-4 grid gap-2.5 @lg:grid-cols-3">
        <SelectField aria-label="Serviço" value={offer} onChange={(e) => setOffer(e.target.value as OfferKind)}>
          {OFFERS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.short}
            </option>
          ))}
        </SelectField>
        <SelectField aria-label="Canal" value={channel} onChange={(e) => setChannel(e.target.value as Channel)}>
          {CHANNELS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </SelectField>
        <SelectField aria-label="Tom" value={tone} onChange={(e) => setTone(e.target.value as Tone)}>
          {TONES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="mt-2.5 grid gap-2.5 @lg:grid-cols-[minmax(0,1fr)_auto]">
        <input
          aria-label="Seu diferencial (opcional)"
          value={differential}
          onChange={(e) => setDifferential(e.target.value)}
          maxLength={160}
          placeholder="Opcional: um diferencial seu (ex.: entrego em 7 dias)"
          className={inputClass}
        />
        <button
          type="button"
          onClick={generate}
          disabled={busy || out}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-blue px-6 text-[14px] font-semibold text-white transition-[background-color,transform] hover:bg-blue-strong active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? "Escrevendo…" : "Gerar modelo"}
        </button>
      </div>
      {allowance && (
        <p className="mt-2 text-[12px] text-muted">
          {allowance.restantes} de {allowance.limite} {allowance.limite === 1 ? "modelo" : "modelos"} com IA{" "}
          {allowance.periodo === "total" ? "no plano grátis" : "neste mês"}. Os modelos da biblioteca não têm limite.
        </p>
      )}
      {limit && <LimitCard className="mt-3" title="Limite de modelos com IA" message={limit.message} upgrade={limit.upgrade} />}
      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[12.5px] text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

/* ------------------------------- Editor ------------------------------- */

function Editor({
  selected,
  draft,
  onDraft,
  ownTemplate,
  canSave,
  onSaved,
  onDeleted,
}: {
  selected: string;
  draft: Draft;
  onDraft: (d: Draft) => void;
  ownTemplate?: MessageTemplate;
  canSave: boolean;
  onSaved: (t: MessageTemplate) => void;
  onDeleted: () => void;
}) {
  const { profile } = useProfile();
  const ids = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<{ text: string; limit?: boolean } | null>(null);
  const [seed, setSeed] = useState(0);

  // Outro modelo escolhido na lista: limpa os avisos do anterior.
  const [shown, setShown] = useState(selected);
  if (shown !== selected) {
    setShown(selected);
    setNotice(null);
    setError(null);
  }

  const set = (patch: Partial<Draft>) => {
    onDraft({ ...draft, ...patch });
    setNotice(null);
  };

  function insertVariable(key: string) {
    const el = area.current;
    const token = `{${key}}`;
    if (!el) return set({ body: draft.body + token });
    const start = el.selectionStart ?? draft.body.length;
    const end = el.selectionEnd ?? start;
    const body = draft.body.slice(0, start) + token + draft.body.slice(end);
    set({ body });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function save() {
    setBusy(true);
    setError(null);
    const result = await saveTemplate({ id: draft.id, name: draft.name, channel: draft.channel, offer: draft.offer, body: draft.body });
    setBusy(false);
    if (!result.ok) return setError({ text: result.error, limit: result.limit });
    onDraft(draftOf(result.template));
    onSaved(result.template);
    setShown(result.template.id);
    setNotice(draft.id ? "Alterações salvas." : "Modelo salvo nos seus modelos.");
  }

  async function makeDefault() {
    if (!ownTemplate) return;
    setBusy(true);
    const ok = await setDefaultTemplate(ownTemplate.id);
    setBusy(false);
    if (ok) setNotice("Este é o seu modelo padrão. A ficha da empresa usa ele primeiro.");
    else setError({ text: "Não foi possível marcar como padrão. Tente de novo." });
  }

  async function remove() {
    if (!ownTemplate) return;
    setBusy(true);
    const ok = await deleteTemplate(ownTemplate.id);
    setBusy(false);
    if (ok) onDeleted();
    else setError({ text: "Não foi possível excluir. Tente de novo." });
  }

  const preview = renderTemplate(
    draft.body,
    {
      company: sampleFor(draft.offer),
      offerKind: draft.offer,
      offer: profile.offer || offerInfo(draft.offer).label,
      sellerName: profile.sellerName || "Seu nome",
    },
    seed,
  );
  const empty = draft.body.trim().length === 0;
  const saveLabel = draft.id ? "Salvar alterações" : draft.fromLibrary ? "Salvar como meu modelo" : "Salvar modelo";

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <section aria-label="Editar modelo" className="@container min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-[minmax(0,1fr)_9rem_minmax(0,11rem)]">
          <div className="col-span-2 min-w-0 @2xl:col-span-1">
            <FieldLabel htmlFor={`${ids}-nome`}>Nome do modelo</FieldLabel>
            <input id={`${ids}-nome`} value={draft.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} className={inputClass} />
          </div>
          <div>
            <FieldLabel htmlFor={`${ids}-canal`}>Canal</FieldLabel>
            <SelectField id={`${ids}-canal`} value={draft.channel} onChange={(e) => set({ channel: e.target.value as Channel })}>
              {CHANNELS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </SelectField>
          </div>
          <div className="min-w-0">
            <FieldLabel htmlFor={`${ids}-oferta`}>Oferta</FieldLabel>
            <SelectField id={`${ids}-oferta`} value={draft.offer} onChange={(e) => set({ offer: e.target.value as OfferKind })}>
              {OFFERS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.short}
                </option>
              ))}
            </SelectField>
          </div>
        </div>

        <div className="mt-4">
          <FieldLabel htmlFor={`${ids}-texto`}>Texto</FieldLabel>
          <textarea
            id={`${ids}-texto`}
            ref={area}
            value={draft.body}
            onChange={(e) => set({ body: e.target.value })}
            rows={9}
            maxLength={2000}
            placeholder="Escreva o modelo. Use as variáveis abaixo para o texto mudar em cada empresa."
            className="w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-3 text-[14px] leading-relaxed text-ink outline-none transition-[border-color,box-shadow] placeholder:text-muted hover:border-line-strong focus:border-blue focus:shadow-[0_0_0_4px_var(--color-blue-tint)]"
          />
        </div>

        <div className="mt-3">
          <p className="text-[12.5px] font-medium text-ink-soft">Inserir variável</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {VARIABLES.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => insertVariable(v.key)}
                title={v.label}
                className="rounded-lg border border-line bg-paper px-2 py-1 font-mono text-[12px] text-ink-soft transition-colors hover:border-blue hover:text-blue-ink"
              >
                {`{${v.key}}`}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            {"{observacao}"} vira uma frase sobre o que o Google mostra da empresa (sem site, poucas avaliações, nota…). Para variar o
            texto entre empresas, use {"{Oi|Olá}"}.
          </p>
        </div>

        {error &&
          (error.limit ? (
            <LimitCard className="mt-4" title="Limite de modelos" message={error.text} />
          ) : (
            <p role="alert" className="mt-4 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[12.5px] text-danger">
              {error.text}
            </p>
          ))}
        {notice && (
          <p role="status" className="mt-4 flex items-center gap-1.5 text-[13px] text-blue-ink">
            <IconCheck size={15} />
            {notice}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={save} disabled={busy || empty || !canSave}>
            {saveLabel}
          </Button>
          {ownTemplate && !ownTemplate.isDefault && (
            <Button onClick={makeDefault} disabled={busy}>
              Usar como padrão
            </Button>
          )}
          {ownTemplate && (
            <Button variant="ghost" onClick={remove} disabled={busy} className="text-danger hover:text-danger">
              <IconTrash size={15} />
              Excluir
            </Button>
          )}
        </div>
        {!canSave && <p className="mt-2 text-[12px] text-muted">Não foi possível carregar seus modelos agora; a biblioteca continua disponível.</p>}
      </section>

      <section aria-labelledby={`${ids}-previa`} className="min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={`${ids}-previa`} className="text-[15px] font-semibold text-ink">
              Como o lead vai ler
            </h2>
            <p className="mt-0.5 text-[12.5px] text-muted">Com um negócio de exemplo.</p>
          </div>
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            disabled={empty}
            className="shrink-0 rounded-lg px-2 py-1 text-[12.5px] font-medium text-blue-ink transition-colors hover:bg-blue-tint disabled:opacity-40"
          >
            Outra variação
          </button>
        </div>
        <div className={cx("mt-4 rounded-xl p-3", draft.channel === "whatsapp" ? "bg-[#efe7dc]" : "bg-paper")}>
          {empty ? (
            <p className="p-2 text-[13px] text-muted">A prévia aparece aqui.</p>
          ) : (
            <p
              className={cx(
                "whitespace-pre-wrap break-words text-[14px] leading-relaxed text-[#111b21]",
                draft.channel === "whatsapp" ? "ml-auto max-w-[92%] rounded-xl rounded-tr-sm bg-[#d9fdd3] px-3 py-2 shadow-sm" : "px-1",
              )}
            >
              {preview}
            </p>
          )}
        </div>
        {!profile.sellerName && (
          <p className="mt-2 text-[12px] text-muted">“Seu nome” vira o nome que você informar no seu perfil, em Conta e pagamentos.</p>
        )}
      </section>
    </div>
  );
}
