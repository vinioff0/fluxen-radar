"use client";

import { useMemo } from "react";
import { OFFERS, offerInfo } from "@/lib/offers";
import { setOfferKind, useOfferKind } from "./offer-kind-store";
import { SEGMENTS, type Segment } from "./data";
import { Combobox, type ComboOption } from "./combobox";
import { IconBox, IconChevronDown, IconFilter, IconMap, IconPin, IconSearch } from "./icons";
import { SegmentIcon } from "./segment-icon";
import { Chip, cx, FieldLabel, SectionLabel, TextField } from "./ui";
import { saveProfile, useProfile } from "./profile-store";
import { useEstados, useMunicipios } from "./use-localidades";

export type Filters = {
  offer: string;
  query: string;
  segments: Segment[];
  /** sigla da UF ("" = nenhuma) */
  state: string;
  /** código IBGE do município — identificador interno da cidade ("" = nenhuma cidade escolhida) */
  cityCode: string;
  /** nome do município segundo o IBGE, só para exibição */
  city: string;
  /** mostrar só as oportunidades para o que a pessoa vende (sem site, pouca presença…) */
  onlyOpportunities: boolean;
};

/** Barra de busca por nome/bairro (fica no topo do painel). */
export function QueryBar({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div role="search">
      <TextField
        id="query"
        size="lg"
        label="Buscar empresa por nome ou bairro"
        icon={<IconSearch size={18} />}
        value={value}
        onChange={onChange}
        placeholder="Buscar por nome ou bairro"
      />
    </div>
  );
}

export function activeFilterCount(f: Filters) {
  return f.segments.length + (f.onlyOpportunities ? 1 : 0);
}

/**
 * Filtros recolhíveis.
 * expanded === null → padrão por tamanho de tela (aberto no desktop, fechado no celular).
 */
export function FiltersSection({
  filters,
  onChange,
  segmentCounts,
  expanded,
  onToggle,
  singleSegment = false,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
  segmentCounts: Record<Segment, number>;
  expanded: boolean | null;
  onToggle: () => void;
  /** fonte que busca um segmento por vez (Google): os chips viram escolha única e não mostram contagem prévia */
  singleSegment?: boolean;
}) {
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => onChange({ ...filters, [key]: value });
  const { profile } = useProfile();
  const offerKind = useOfferKind();
  const offer = offerInfo(offerKind);
  const active = offer.onlyLabel ? activeFilterCount(filters) : filters.segments.length;

  function toggleSegment(segment: Segment) {
    const has = filters.segments.includes(segment);
    if (singleSegment) return set("segments", has ? [] : [segment]);
    set("segments", has ? filters.segments.filter((s) => s !== segment) : [...filters.segments, segment]);
  }

  const bodyVisibility =
    expanded === null ? "hidden lg:block" : expanded ? "block collapse-in" : "hidden";
  const chevron = expanded === null ? "lg:rotate-180" : expanded ? "rotate-180" : "";

  return (
    <div>
      {/* Região: sempre visível */}
      <RegionPicker
        state={filters.state}
        cityCode={filters.cityCode}
        onChange={(state, cityCode, city) => onChange({ ...filters, state, cityCode, city })}
      />
      <OfferPicker />
      {/* Cabeçalho recolhível */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded ?? undefined}
        aria-controls="filtros-avancados"
        className="group mt-5 flex w-full items-center justify-between rounded-xl border border-line bg-paper/60 px-3.5 py-2.5 text-left transition-colors duration-200 hover:border-line-strong hover:bg-paper"
      >
        <span className="flex items-center gap-2.5 text-[14px] font-medium text-ink">
          <IconFilter size={17} className="text-muted transition-colors group-hover:text-ink" />
          Segmentos e oferta
          {active > 0 && (
            <span key={active} className="pop rounded-md bg-blue px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-white">
              {active}
            </span>
          )}
        </span>
        <IconChevronDown size={17} className={cx("text-muted transition-transform duration-300 ease-[var(--ease-out-expo)]", chevron)} />
      </button>

      <div id="filtros-avancados" className={cx("pt-5", bodyVisibility)}>
        <fieldset>
          <legend className="sr-only">Segmentos</legend>
          <SectionLabel
            action={
              filters.segments.length > 0 && (
                <button
                  type="button"
                  onClick={() => set("segments", [])}
                  className="text-[12px] font-medium text-blue-ink transition-colors hover:text-blue-ink"
                >
                  Limpar
                </button>
              )
            }
          >
            {singleSegment ? "Segmento" : "Segmentos"}
          </SectionLabel>
          {singleSegment && (
            <p className="-mt-1 mb-2.5 text-[12px] leading-relaxed text-muted">Escolha um segmento por vez. Cada busca conta no limite do seu plano.</p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {SEGMENTS.map((s) => (
              <Chip
                key={s}
                selected={filters.segments.includes(s)}
                onClick={() => toggleSegment(s)}
                icon={<SegmentIcon segment={s} size={15} />}
                count={singleSegment ? (filters.segments.includes(s) && segmentCounts[s] > 0 ? segmentCounts[s] : undefined) : segmentCounts[s]}
                disabled={!singleSegment && segmentCounts[s] === 0 && !filters.segments.includes(s)}
              >
                {s}
              </Chip>
            ))}
          </div>
        </fieldset>

        {offer.onlyLabel && (
          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface px-3.5 py-3 transition-colors hover:border-line-strong">
            <input
              type="checkbox"
              checked={filters.onlyOpportunities}
              onChange={(e) => set("onlyOpportunities", e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-[var(--color-blue)]"
            />
            <span>
              <span className="block text-[14px] font-medium text-ink">{offer.onlyLabel}</span>
              <span className="mt-0.5 block text-[12px] leading-relaxed text-muted">{offer.rule}</span>
            </span>
          </label>
        )}

        <div className="mt-5">
          <FieldLabel htmlFor="offer">Descreva seu serviço (para a IA)</FieldLabel>
          <TextField
            id="offer"
            icon={<IconBox size={17} />}
            value={profile.offer}
            onChange={(v) => saveProfile({ offer: v })}
            placeholder="Ex.: chatbot de WhatsApp para agendamento"
          />
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">Fica salvo na sua conta e é usado pela IA para escrever as mensagens.</p>
        </div>
      </div>
    </div>
  );
}

/** "O que você vende": decide o que o Radar destaca como oportunidade. Sempre visível. */
function OfferPicker() {
  const kind = useOfferKind();
  const offer = offerInfo(kind);
  return (
    <fieldset className="mt-5">
      <legend className="contents">
        <SectionLabel>O que você vende</SectionLabel>
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {OFFERS.map((o) => (
          <Chip key={o.id} selected={kind === o.id} onClick={() => setOfferKind(o.id)}>
            {o.short}
          </Chip>
        ))}
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-muted">
        <span className="text-ink-soft">{offer.label}</span> ({offer.examples}).{" "}
        {offer.onlyLabel ? `Oportunidade: ${offer.rule.charAt(0).toLowerCase()}${offer.rule.slice(1)}` : offer.rule}
      </p>
    </fieldset>
  );
}

/**
 * Estado e cidade, com busca por nome.
 * Estados: lista do IBGE (carregada uma vez). Municípios: só os da UF escolhida, carregados ao trocar de UF.
 */
export function RegionPicker({
  state,
  cityCode,
  onChange,
}: {
  state: string;
  cityCode: string;
  onChange: (state: string, cityCode: string, cityName: string) => void;
}) {
  const estados = useEstados();
  const municipios = useMunicipios(state || null);

  const stateOptions = useMemo<ComboOption[]>(
    () => (estados.status === "ready" ? estados.data.estados.map((e) => ({ value: e.sigla, label: e.nome, hint: e.sigla })) : []),
    [estados],
  );
  const cityOptions = useMemo<ComboOption[]>(
    () => (municipios.status === "ready" ? municipios.data.municipios.map((m) => ({ value: String(m.id), label: m.nome })) : []),
    [municipios],
  );

  const cityCount = municipios.status === "ready" ? municipios.data.municipios.length : null;

  return (
    <div>
      <SectionLabel
        action={
          cityCount !== null && (
            <span className="text-[11px] tabular-nums text-muted">
              {cityCount.toLocaleString("pt-BR")} municípios · IBGE
            </span>
          )
        }
      >
        Região
      </SectionLabel>
      <div className="space-y-2">
        <Combobox
          label="Estado"
          icon={<IconMap size={16} />}
          options={stateOptions}
          value={state}
          onChange={(uf) => uf !== state && onChange(uf, "", "")}
          placeholder="Escolha o estado"
          status={estados.status === "ready" ? "ready" : estados.status === "error" ? "error" : "loading"}
          statusText={estados.status === "error" ? "Não foi possível carregar os estados." : "Carregando estados…"}
          onRetry={estados.retry}
        />
        <Combobox
          label="Cidade"
          icon={<IconPin size={16} />}
          options={cityOptions}
          value={cityCode}
          onChange={(code) => onChange(state, code, cityOptions.find((o) => o.value === code)?.label ?? "")}
          placeholder={state ? "Digite ou escolha a cidade" : "Escolha um estado primeiro"}
          status={
            !state ? "disabled" : municipios.status === "ready" ? "ready" : municipios.status === "error" ? "error" : "loading"
          }
          statusText={
            !state
              ? "Escolha um estado primeiro"
              : municipios.status === "error"
                ? "Não foi possível carregar os municípios do IBGE."
                : "Carregando municípios…"
          }
          onRetry={municipios.retry}
          clearable
        />
        {estados.status === "ready" && estados.data.fonte === "reserva" && (
          <p className="text-[12px] leading-relaxed text-muted">IBGE indisponível: usando a lista fixa das 27 UFs.</p>
        )}
      </div>
    </div>
  );
}
