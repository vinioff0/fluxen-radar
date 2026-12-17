"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CompanySheet } from "./company-sheet";
import { normalizeText } from "@/lib/localidades";
import { LimitCard } from "@/components/plans/limit-card";
import { companySource, LimitError, type CompanySearchResult } from "./company-source";
import { noneOf, SEGMENTS, type CityInfo, type Company, type Segment } from "./data";
import { IconArrowRight, IconBookmark, IconFilter, IconGlobe, IconInfo, IconList, IconMap, IconPin, IconPlay } from "./icons";
import { dismissLeadsError, useLeadsState, useSavedLeads } from "./leads-store";
import { setLastSearch } from "./last-search-store";
import { Onboarding } from "./onboarding";
import { useProfile } from "./profile-store";
import { useOfferKind } from "./offer-kind-store";
import { isOpportunity, offerInfo } from "@/lib/offers";
import { GoogleMap } from "./google-map";
import { MapCanvas } from "./map-canvas";
import { ResultsList } from "./results-list";
import { activeFilterCount, FiltersSection, QueryBar, type Filters } from "./search-panel";
import { SegmentIcon } from "./segment-icon";
import { SequenceMode } from "./sequence-mode";
import { Chip, cx, DemoBadge, Stat } from "./ui";
import { useRemote } from "./use-remote";

const EMPTY_FILTERS: Filters = { offer: "", query: "", segments: [], state: "", cityCode: "", city: "", onlyOpportunities: false };

const BY_SEGMENT = companySource.capabilities.searchBy === "cidade-e-segmento";
const MAP_KIND = companySource.capabilities.map;
const HAS_MAP = MAP_KIND !== "nenhum";

/** chave "UF|código IBGE|segmento" → uma busca na fonte de empresas */
function loadCompanies(key: string): Promise<CompanySearchResult> {
  const [uf, cityCode, segment] = key.split("|");
  return companySource.search({ uf, cityCode, segment: (segment || undefined) as Segment | undefined });
}

/** Páginas extras ("Carregar mais") de uma busca. */
type MorePages = {
  key: string;
  companies: Company[];
  nextPageToken?: string;
  loading: boolean;
  error?: string;
  limit?: { message: string; upgrade: boolean };
};

/**
 * Espera o perfil carregar para abrir o Radar na cidade inicial da pessoa (primeiro acesso).
 * Demonstração: abre em Curitiba, que tem empresas fictícias.
 */
export function RadarWorkspace() {
  const { status, profile } = useProfile();
  if (status !== "ready") return <WorkspaceSkeleton />;
  const initial: Filters = companySource.isDemo
    ? { ...EMPTY_FILTERS, state: "PR", cityCode: "4106902", city: "Curitiba" }
    : { ...EMPTY_FILTERS, state: profile.homeUf || "SC", cityCode: profile.homeCityCode, city: profile.homeCity };
  return <Workspace initial={initial} firstAccess={!profile.onboardedAt} />;
}

function WorkspaceSkeleton() {
  return (
    <div className="flex h-full flex-col" aria-busy="true" aria-label="Carregando o Radar">
      <div className="h-16 shrink-0 border-b border-line bg-surface" />
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-[384px] shrink-0 space-y-3 border-r border-line bg-surface p-5 lg:block">
          {[0, 1, 2].map((i) => (
            <span key={i} className="block h-11 animate-pulse rounded-xl bg-paper" />
          ))}
        </div>
        <div className="map-dark relative flex-1 bg-night" />
      </div>
    </div>
  );
}

function Workspace({ initial, firstAccess }: { initial: Filters; firstAccess: boolean }) {
  const [filters, setFilters] = useState<Filters>(initial);
  const [onboarding, setOnboarding] = useState(firstAccess);
  const leadsState = useLeadsState();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"lista" | "mapa">("lista");
  const [more, setMore] = useState<MorePages | null>(null);
  const [filtersOpen, setFiltersOpen] = useState<boolean | null>(null);
  const [sequenceOpen, setSequenceOpen] = useState(false);
  const closeSequence = useCallback(() => setSequenceOpen(false), []);
  const panelRef = useRef<HTMLElement>(null);
  const leads = useSavedLeads();
  const { profile } = useProfile();
  const savedIds = useMemo(() => new Set(leads.map((l) => l.companyId)), [leads]);

  // Empresas da cidade escolhida (demonstração: uma busca por cidade; Google: uma por cidade e segmento).
  const searchSegment = BY_SEGMENT ? (filters.segments[0] ?? null) : null;
  const regionKey =
    filters.state && filters.cityCode && (!BY_SEGMENT || searchSegment)
      ? `${filters.state}|${filters.cityCode}|${searchSegment ?? ""}`
      : null;
  const search = useRemote("empresas", regionKey, loadCompanies);
  const found = search.status === "ready" ? search.data : null;
  const extra = more && more.key === regionKey ? more : null;
  const nextPageToken = extra ? extra.nextPageToken : found?.nextPageToken;

  const allCompanies = useMemo(() => {
    const list = [...(found?.companies ?? []), ...(extra?.companies ?? [])];
    const ids = new Set<string>();
    return list.filter((c) => !ids.has(c.id) && ids.add(c.id));
  }, [found, extra]);

  async function loadMore() {
    if (!regionKey || !nextPageToken || extra?.loading) return;
    const key = regionKey;
    const [uf, cityCode, segment] = key.split("|");
    const kept = extra?.companies ?? [];
    setMore({ key, companies: kept, nextPageToken, loading: true });
    try {
      const page = await companySource.search({ uf, cityCode, segment: segment as Segment, pageToken: nextPageToken });
      setMore({ key, companies: [...kept, ...page.companies], nextPageToken: page.nextPageToken, loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha ao carregar";
      const limit = err instanceof LimitError ? { message: err.message, upgrade: err.upgrade } : undefined;
      setMore({ key, companies: kept, nextPageToken, loading: false, error: limit ? undefined : message, limit });
    }
  }

  const mapRegion: CityInfo | undefined = filters.cityCode
    ? (found?.region ?? { code: filters.cityCode, name: filters.city, state: filters.state, districts: [] })
    : undefined;

  // Busca por nome/bairro e segmentos: refinamento local sobre o que a fonte devolveu.
  const inCity = useMemo(() => {
    const q = normalizeText(filters.query);
    const all = allCompanies;
    return q ? all.filter((c) => normalizeText(`${c.name} ${c.district}`).includes(q)) : all;
  }, [allCompanies, filters.query]);

  // O que a pessoa vende decide o que é oportunidade (sem site, pouca presença, nota baixa…).
  const offerKind = useOfferKind();
  const offer = offerInfo(offerKind);
  const onlyOpp = filters.onlyOpportunities && offer.onlyLabel !== null;

  const results = useMemo(
    () =>
      inCity.filter(
        (c) =>
          (filters.segments.length === 0 || filters.segments.includes(c.segment)) && (!onlyOpp || isOpportunity(offerKind, c)),
      ),
    [inCity, filters.segments, onlyOpp, offerKind],
  );

  // Oportunidades: quantas empresas da busca (antes do filtro "só oportunidades") servem para o que a pessoa vende.
  const pool = useMemo(
    () => inCity.filter((c) => filters.segments.length === 0 || filters.segments.includes(c.segment)),
    [inCity, filters.segments],
  );
  const opportunityCount = pool.filter((c) => isOpportunity(offerKind, c) && !c.flags?.closed).length;
  const searching = search.status === "loading" || !!extra?.loading;

  // Resumo da busca (só contagens) para a página Planos mostrar a oportunidade real.
  useEffect(() => {
    if (!found || !searchSegment || !filters.city || companySource.isDemo) return;
    const total = allCompanies.filter((c) => c.segment === searchSegment).length;
    const withoutSite = allCompanies.filter((c) => c.segment === searchSegment && !c.hasWebsite && !c.flags?.closed).length;
    if (total > 0) setLastSearch({ segment: searchSegment, city: filters.city, uf: filters.state, total, withoutSite });
  }, [found, allCompanies, searchSegment, filters.city, filters.state]);

  const segmentCounts = useMemo(() => {
    const counts = Object.fromEntries(SEGMENTS.map((s) => [s, 0])) as Record<Segment, number>;
    inCity.forEach((c) => counts[c.segment]++);
    return counts;
  }, [inCity]);

  // Segmentos marcados que não têm nenhuma empresa nesta cidade (com a busca atual).
  // A seleção é mantida ao trocar de cidade (prospectar o mesmo segmento em várias cidades),
  // mas a interface avisa quando ela não encontra nada aqui.
  const emptySegments = filters.segments.filter((s) => segmentCounts[s] === 0);

  const savedHere = results.filter((c) => savedIds.has(c.id)).length;
  // Negócios ainda não salvos na lista atual: o que a prospecção em sequência pode percorrer.
  const notSavedYet = results.filter((c) => !savedIds.has(c.id) && !c.flags?.closed).length;
  const selected = results.find((c) => c.id === selectedId);
  const closeSheet = useCallback(() => setSelectedId(null), []);

  function changeFilters(next: Filters) {
    setFilters(next);
    if (next.cityCode !== filters.cityCode || next.state !== filters.state) setSelectedId(null);
  }

  function toggleSegment(s: Segment) {
    const has = filters.segments.includes(s);
    const segments = BY_SEGMENT ? (has ? [] : [s]) : has ? filters.segments.filter((x) => x !== s) : [...filters.segments, s];
    changeFilters({ ...filters, segments });
  }

  function toggleFilters() {
    // null = padrão por tela; o primeiro clique inverte o estado visível atual
    const isDesktop = typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;
    setFiltersOpen((v) => !(v ?? isDesktop));
  }

  function openFilters() {
    setFiltersOpen(true);
    panelRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  const listKey = `${filters.state}-${filters.cityCode}-${filters.segments.join(",")}-${onlyOpp ? `s-${offerKind}` : "t"}`;
  const active = activeFilterCount(filters);

  // Por que não há lista: sem estado/cidade, carregando, erro ou cidade fora da demonstração.
  const notice: RegionNoticeKind | null = !filters.state
    ? "sem-estado"
    : !filters.cityCode
      ? "sem-cidade"
      : BY_SEGMENT && !searchSegment
        ? "sem-segmento"
        : search.status === "error"
        ? search.error instanceof LimitError
          ? "limite"
          : "erro"
        : search.status !== "ready"
          ? "carregando"
          : found?.coverage === "sem-cobertura"
            ? "sem-cobertura"
            : null;

  function goToDemoCity(uf: string, cityCode: string, city: string) {
    changeFilters({ ...filters, state: uf, cityCode, city, query: "", segments: [] });
  }

  function removeSegments(list: Segment[]) {
    changeFilters({ ...filters, segments: filters.segments.filter((x) => !list.includes(x)) });
  }

  // Sem resultados por causa dos filtros (a cidade tem empresas, mas nenhuma passa nos filtros).
  const filteredOut = !notice && results.length === 0 && allCompanies.length > 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Cabeçalho */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Radar</h1>
          <span aria-hidden="true" className="hidden text-line-strong sm:inline">
            /
          </span>
          <p className="hidden min-w-0 items-center gap-1.5 truncate text-sm text-ink-soft sm:flex">
            <IconPin size={15} className="shrink-0 text-blue-ink" />
            <span className={cx("truncate", !filters.city && "text-muted")}>
              {filters.city
                ? `${filters.city}, ${filters.state}`
                : filters.state
                  ? `Escolha uma cidade em ${filters.state}`
                  : "Escolha estado e cidade"}
            </span>
            {profile.offer && (
              <span className="hidden truncate text-muted md:inline">
                · clientes para <span className="font-medium text-ink">{profile.offer}</span>
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1.5 xl:flex" aria-live="polite">
            <Stat value={results.length} label={results.length === 1 ? "empresa" : "empresas"} />
            <Stat value={savedHere} label={savedHere === 1 ? "salva aqui" : "salvas aqui"} tone="blue" />
          </div>
          {companySource.isDemo && <DemoBadge className="hidden md:inline-flex" />}
          <Link
            href="/leads"
            className="group inline-flex h-9 items-center gap-2 rounded-[10px] border border-line bg-surface pl-3 pr-1.5 text-[13px] font-medium text-ink shadow-[0_1px_2px_rgba(10,16,34,0.04)] transition-[border-color,background-color,transform] duration-200 hover:border-line-strong hover:bg-paper active:scale-[0.97]"
          >
            <IconBookmark size={16} className="text-blue-ink transition-transform duration-300 group-hover:-translate-y-px" />
            <span className="hidden sm:inline">Leads salvos</span>
            <span
              key={leads.length}
              className="pop min-w-6 rounded-md bg-blue px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold tabular-nums text-white"
            >
              {leads.length}
            </span>
          </Link>
        </div>
      </header>

      {/* Alternância lista/mapa (celular e tablet) */}
      <div className={cx("shrink-0 border-b border-line bg-surface px-4 py-2.5 lg:hidden", !HAS_MAP && "hidden")}>
        <div role="tablist" aria-label="Visualização" className="relative grid grid-cols-2 rounded-xl bg-night p-1 ring-1 ring-line">
          <span
            aria-hidden="true"
            className={cx(
              "absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-paper shadow-[0_1px_3px_rgba(0,0,0,0.4)] transition-transform duration-300 ease-[var(--ease-out-expo)]",
              mobileView === "mapa" && "translate-x-full",
            )}
          />
          {(
            [
              ["lista", "Lista", IconList],
              ["mapa", "Mapa", IconMap],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mobileView === value}
              onClick={() => setMobileView(value)}
              className={cx(
                "relative flex h-9 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors duration-200",
                mobileView === value ? "text-ink" : "text-muted hover:text-ink",
              )}
            >
              <Icon size={16} />
              {label}
              <span className="font-mono text-[11px] tabular-nums text-muted">{results.length}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Painel: busca, filtros e resultados */}
        <section
          ref={panelRef}
          aria-label="Pesquisa e resultados"
          className={cx(
            "scroll-thin relative min-h-0 w-full shrink-0 overflow-y-auto border-r border-line bg-surface lg:block lg:w-[384px] xl:w-[408px]",
            mobileView === "lista" || !HAS_MAP ? "block" : "hidden",
          )}
        >
          <div className="space-y-5 px-4 pb-6 pt-5 sm:px-5">
            <QueryBar value={filters.query} onChange={(query) => changeFilters({ ...filters, query })} />
            <FiltersSection
              filters={filters}
              onChange={changeFilters}
              segmentCounts={segmentCounts}
              expanded={filtersOpen}
              onToggle={toggleFilters}
              singleSegment={BY_SEGMENT}
            />
          </div>

          {/* Cabeçalho fixo dos resultados */}
          <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-y border-line bg-surface/90 px-4 py-3 backdrop-blur-md sm:px-5">
            <div className="flex items-baseline gap-2">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Empresas</h2>
              <span key={results.length} className="pop font-mono text-[12px] tabular-nums text-muted" aria-live="polite">
                {results.length} {results.length === 1 ? "resultado" : "resultados"}
              </span>
            </div>
            <button
              type="button"
              onClick={openFilters}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-paper hover:text-ink"
            >
              <IconFilter size={15} />
              Filtros
              {active > 0 && (
                <span className="rounded bg-blue px-1 font-mono text-[10.5px] font-semibold tabular-nums text-white">{active}</span>
              )}
            </button>
          </div>
          {!notice && pool.length > 0 && offer.countLabel && (
            <OpportunityBar total={pool.length} count={opportunityCount} label={offer.countLabel} segment={searchSegment ?? filters.segments[0]} />
          )}
          {!notice && notSavedYet > 0 && (
            <div className="border-b border-line bg-surface px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={() => setSequenceOpen(true)}
                className="group flex w-full items-center gap-3 rounded-xl border border-blue-bright/50 bg-blue-tint/60 px-3.5 py-2.5 text-left transition-[border-color,background-color,transform] hover:border-blue-bright hover:bg-blue-tint active:scale-[0.99]"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue text-white">
                  <IconPlay size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-ink">Prospectar em sequência</span>
                  <span className="block text-[12.5px] text-ink-soft">Um negócio por vez, com a mensagem pronta</span>
                </span>
                <IconArrowRight size={16} className="shrink-0 text-blue-ink transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          )}

          <div className="px-2.5 pb-8 pt-3 sm:px-3">
            {notice ? (
              <RegionNotice
                kind={notice}
                state={filters.state}
                cityCode={filters.cityCode}
                city={filters.city}
                segment={searchSegment ?? undefined}
                onRetry={search.retry}
                errorMessage={search.status === "error" ? search.message : undefined}
                limitUpgrade={search.status === "error" && search.error instanceof LimitError ? search.error.upgrade : undefined}
                afterOnboarding={!onboarding && firstAccess}
                onPickDemoCity={goToDemoCity}
              />
            ) : (
              <ResultsList
                companies={results}
                selectedId={selectedId}
                hoveredId={hoveredId}
                savedIds={savedIds}
                onSelect={setSelectedId}
                onHover={setHoveredId}
                listKey={listKey}
                activeFilters={{
                  city: filters.city,
                  query: filters.query.trim(),
                  segments: filters.segments,
                  emptySegments,
                  onRemoveSegments: removeSegments,
                  onClearQuery: () => changeFilters({ ...filters, query: "" }),
                  onlyOpportunities: onlyOpp,
                  onShowAll: () => changeFilters({ ...filters, onlyOpportunities: false }),
                  foundTotal: allCompanies.length,
                  searchedSegment: searchSegment ?? undefined,
                }}
              />
            )}
            {!notice && extra?.limit && (
              <LimitCard className="mx-1.5 mt-3" message={extra.limit.message} upgrade={extra.limit.upgrade} />
            )}
            {!notice && !extra?.limit && (nextPageToken || extra?.error) && (
              <div className="mx-1.5 mt-3 text-center">
                <button
                  type="button"
                  onClick={loadMore}
                  disabled={extra?.loading}
                  className="inline-flex h-10 w-full items-center justify-center rounded-[10px] border border-line bg-surface px-4 text-[13.5px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-paper disabled:cursor-wait disabled:opacity-60"
                >
                  {extra?.loading ? "Carregando…" : extra?.error ? "Tentar carregar mais de novo" : "Carregar mais empresas"}
                </button>
                {extra?.error && <p className="mt-2 text-[12px] text-danger">{extra.error}</p>}
                {!extra?.error && BY_SEGMENT && <p className="mt-1.5 text-[11.5px] text-muted">Carregar mais conta como mais uma busca do seu plano.</p>}
              </div>
            )}
            <p className="mx-1.5 mt-6 flex gap-2 rounded-xl border border-dashed border-line-strong px-3 py-2.5 text-[12px] leading-relaxed text-muted">
              <IconInfo size={16} className="mt-px shrink-0" />
              <span>
                {companySource.isDemo
                  ? "Estados e municípios vêm do IBGE. As empresas, endereços e telefones são fictícios (demonstração) e existem só para algumas cidades."
                  : `Estados e municípios: IBGE. Dados das empresas: ${companySource.capabilities.attribution}. Site, nota e avaliações são os cadastrados no Google: use como pista e confira antes de abordar.`}
              </span>
            </p>
          </div>
        </section>

        {/* Mapa */}
        <section
          aria-label={MAP_KIND === "google" ? "Mapa" : HAS_MAP ? "Mapa ilustrativo" : "Ficha da empresa"}
          className={cx(
            "relative min-h-0 min-w-0 flex-1 lg:block",
            HAS_MAP && mobileView === "mapa" ? "block" : "hidden",
          )}
        >
          {MAP_KIND === "google" ? (
            <GoogleMap
              companies={results}
              selectedId={selectedId}
              hoveredId={hoveredId}
              savedIds={savedIds}
              onSelect={setSelectedId}
              onHover={setHoveredId}
              searching={searching}
              fitKey={regionKey ?? ""}
              sheetOpen={!!selected}
              scanLabel={
                extra?.loading
                  ? "Buscando mais empresas…"
                  : searchSegment
                    ? `Procurando ${searchSegment.toLowerCase()} em ${filters.city}…`
                    : undefined
              }
              emptyMessage={
                notice && notice !== "carregando"
                  ? MAP_NOTICE[notice]
                  : filteredOut
                    ? onlyOpp && !filters.query
                      ? {
                          title: `${noneOf(searchSegment ?? undefined)} ${offer.countLabel} em ${filters.city}`,
                          text: "Tente outro segmento ou uma cidade vizinha.",
                        }
                      : {
                          title: "Nenhuma empresa com os filtros ativos",
                          text: "A busca trouxe empresas, mas nenhuma passa nos filtros marcados. Ajuste no painel.",
                        }
                    : !notice && allCompanies.length === 0
                      ? {
                          title: `${noneOf(searchSegment ?? undefined)} no Google em ${filters.city}`,
                          text: "Tente outro segmento ou uma cidade vizinha.",
                        }
                      : undefined
              }
            />
          ) : HAS_MAP ? (
            <MapCanvas
              city={mapRegion}
              emptyMessage={
                notice
                  ? MAP_NOTICE[notice]
                  : filteredOut
                    ? {
                        title: "Nenhuma empresa com os filtros ativos",
                        text: `${filters.city} tem empresas, mas nenhuma corresponde à busca e aos segmentos marcados. Ajuste no painel.`,
                      }
                    : undefined
              }
              companies={results}
              selectedId={selectedId}
              hoveredId={hoveredId}
              savedIds={savedIds}
              onSelect={setSelectedId}
              onHover={setHoveredId}
              sheetOpen={!!selected}
            />
          ) : (
            <NoMapPanel count={results.length} city={filters.city} state={filters.state} />
          )}

          {HAS_MAP && (
            <>
              {/* Cartão da região (desktop) */}
              <div
                className={cx(
                  "pointer-events-none absolute left-4 top-4 z-10 hidden items-center gap-3 rounded-2xl py-2.5 pl-2.5 pr-4 lg:flex",
                  MAP_KIND === "google"
                    ? "glass-dark text-white"
                    : "border border-line bg-surface/95 shadow-[0_10px_30px_-14px_rgba(10,16,34,0.35)] backdrop-blur",
                )}
              >
                <span
                  className={cx(
                    "flex size-9 items-center justify-center rounded-xl",
                    MAP_KIND === "google" ? "bg-blue/25 text-blue-bright" : "bg-blue-tint text-blue-ink",
                  )}
                >
                  <IconPin size={18} />
                </span>
                <div>
                  <p className={cx("text-[13.5px] font-semibold leading-tight", MAP_KIND === "google" ? "text-white" : "text-ink")}>
                    {filters.city ? `${filters.city} – ${filters.state}` : "Nenhuma cidade escolhida"}
                  </p>
                  <p className={cx("mt-0.5 text-[12px] leading-tight", MAP_KIND === "google" ? "text-haze" : "text-muted")}>
                    <span key={results.length} className="pop inline-block font-mono tabular-nums">
                      {results.length}
                    </span>{" "}
                    {results.length === 1 ? "empresa no mapa" : "empresas no mapa"}
                    {offer.countLabel && opportunityCount > 0 && (
                      <>
                        , {opportunityCount} {offer.countLabel}
                      </>
                    )}
                  </p>
                </div>
              </div>

              {/* Segmentos sobre o mapa (celular/tablet) */}
              <div className="absolute inset-x-0 top-0 z-10 lg:hidden">
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 pb-2 pt-3">
                  <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-2.5 text-[13px] font-semibold text-ink shadow-sm">
                    <IconPin size={15} className="text-blue-ink" />
                    {filters.city || "Sem cidade"}
                  </span>
                  {SEGMENTS.filter((s) => BY_SEGMENT || segmentCounts[s] > 0 || filters.segments.includes(s)).map((s) => (
                    <span key={s} className="shrink-0 rounded-[10px] shadow-sm">
                      <Chip
                        selected={filters.segments.includes(s)}
                        onClick={() => toggleSegment(s)}
                        icon={<SegmentIcon segment={s} size={15} />}
                        count={segmentCounts[s]}
                      >
                        {s}
                      </Chip>
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}

          <CompanySheet company={selected} onClose={closeSheet} mode="panel" />
        </section>
      </div>

      <CompanySheet company={selected} onClose={closeSheet} mode="sheet" />

      {leadsState.limit && leadsState.error && (
        <div className="fixed inset-x-3 bottom-3 z-[55] sm:left-auto sm:right-4 sm:w-[380px]">
          <LimitCard className="panel-glass" message={leadsState.error} onClose={dismissLeadsError} />
        </div>
      )}

      {sequenceOpen && (
        <SequenceMode
          companies={results}
          savedIds={savedIds}
          place={`${searchSegment ? searchSegment.toLowerCase() : "empresas"} em ${filters.city}`}
          onClose={closeSequence}
        />
      )}

      {onboarding && (
        <Onboarding
          onDone={(state, cityCode, city) => {
            setOnboarding(false);
            setFiltersOpen(true);
            changeFilters({ ...filters, state, cityCode, city, segments: [], query: "" });
          }}
        />
      )}
    </div>
  );
}

/* ------------------------- Avisos de região ------------------------- */

type RegionNoticeKind = "sem-estado" | "sem-cidade" | "sem-segmento" | "carregando" | "erro" | "limite" | "sem-cobertura";

const MAP_NOTICE: Record<RegionNoticeKind, { title: string; text: string }> = {
  "sem-estado": { title: "Escolha um estado", text: "Depois, escolha a cidade onde quer prospectar." },
  "sem-cidade": { title: "Escolha uma cidade", text: "Selecione a cidade no painel para ver as empresas no mapa." },
  "sem-segmento": { title: "Escolha um segmento", text: "Marque o tipo de negócio que quer prospectar." },
  carregando: { title: "Carregando empresas…", text: "Buscando empresas para esta cidade." },
  erro: { title: "Não foi possível carregar", text: "A fonte de empresas não respondeu. Tente de novo pelo painel." },
  limite: { title: "Limite de buscas do mês", text: "Veja os planos no painel ao lado para continuar buscando." },
  "sem-cobertura": {
    title: "Sem dados de demonstração aqui",
    text: "A busca de empresas reais ainda não está conectada, e esta cidade não tem empresas fictícias.",
  },
};

function RegionNotice({
  kind,
  state,
  cityCode,
  city,
  segment,
  onRetry,
  errorMessage,
  limitUpgrade,
  afterOnboarding,
  onPickDemoCity,
}: {
  kind: RegionNoticeKind;
  limitUpgrade?: boolean;
  afterOnboarding?: boolean;
  segment?: Segment;
  state: string;
  cityCode: string;
  city: string;
  onRetry: () => void;
  errorMessage?: string;
  onPickDemoCity: (uf: string, cityCode: string, city: string) => void;
}) {
  if (kind === "carregando") {
    return (
      <div>
        <p className="mx-1.5 mb-2 flex items-center gap-2 text-[13px] text-ink-soft" role="status">
          <span className="relative flex size-2.5">
            <span className="absolute inset-0 animate-ping rounded-full bg-blue/60 motion-reduce:hidden" />
            <span className="relative size-2.5 rounded-full bg-blue" />
          </span>
          {segment ? `Procurando ${segment.toLowerCase()} em ${city}…` : `Carregando empresas de ${city}…`}
        </p>
      <ul aria-busy="true" aria-label="Carregando empresas" className="space-y-1.5">
        {[0, 1, 2, 3].map((i) => (
          <li key={i} className="flex items-center gap-3 rounded-2xl px-3 py-3">
            <span className="size-10 shrink-0 animate-pulse rounded-xl bg-paper" />
            <span className="flex-1 space-y-2">
              <span className="block h-3 w-2/3 animate-pulse rounded bg-paper" />
              <span className="block h-2.5 w-1/3 animate-pulse rounded bg-paper" />
            </span>
          </li>
        ))}
      </ul>
      </div>
    );
  }

  if (kind === "limite") {
    return <LimitCard title="Limite de buscas do mês" message={errorMessage ?? "Você chegou ao limite de buscas do seu plano."} upgrade={limitUpgrade} />;
  }

  const covered = (companySource.coveredCities ?? []).filter((c) => c.cityCode !== cityCode);
  const copy = {
    "sem-estado": { title: "Escolha um estado", text: "Use o campo Estado acima. Depois escolha a cidade onde quer prospectar." },
    "sem-cidade": {
      title: `Escolha uma cidade em ${state}`,
      text: "Digite o nome no campo Cidade. A lista traz todos os municípios do estado, segundo o IBGE.",
    },
    "sem-segmento": {
      title: afterOnboarding ? `Tudo pronto em ${city}. Agora escolha o segmento` : "Escolha um segmento",
      text: `Em “Segmento”, logo acima, marque o tipo de negócio que quer encontrar em ${city}. Cada busca traz até 20 empresas e conta uma do seu plano.`,
    },
    erro: {
      title: "Não foi possível carregar as empresas",
      text: `${errorMessage ?? "A fonte de empresas não respondeu."} Tente de novo; se continuar, troque de segmento ou volte em alguns minutos.`,
    },
    "sem-cobertura": {
      title: `Sem dados de demonstração para ${city}`,
      text: "A busca de empresas reais ainda não está conectada. Por enquanto, só estas cidades têm empresas fictícias para testar:",
    },
  }[kind];

  return (
    <div role="status" className="pop rounded-2xl border border-dashed border-line-strong bg-paper/50 px-5 py-7 text-center">
      <p className="text-[15px] font-semibold text-ink">{copy.title}</p>
      <p className="mx-auto mt-1.5 max-w-[36ch] text-[13px] leading-relaxed text-muted">{copy.text}</p>
      {kind === "erro" && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex h-9 items-center rounded-[10px] border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:border-line-strong hover:bg-paper"
        >
          Tentar de novo
        </button>
      )}
      {kind === "sem-cobertura" && covered.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-center gap-1.5">
          {covered.map((c) => (
            <button
              key={c.cityCode}
              type="button"
              onClick={() => onPickDemoCity(c.uf, c.cityCode, c.city)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[12.5px] font-medium text-ink-soft transition-[border-color,color,transform] duration-200 hover:border-line-strong hover:text-ink active:scale-[0.97]"
            >
              <IconPin size={13} className="text-blue-ink" />
              {c.city}
              <span className="font-mono text-[11px] text-muted">{c.uf}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------- Sem mapa (dados do Google) ------------------- */

/**
 * Os termos do Google não permitem exibir dados do Places em mapa que não seja do Google.
 * Até o mapa do Google entrar, esta área só orienta; a ficha da empresa abre por cima dela.
 */
function NoMapPanel({ count, city, state }: { count: number; city: string; state: string }) {
  return (
    <div className="flex h-full items-center justify-center bg-paper px-8">
      <div className="max-w-sm text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-blue-tint text-blue-ink">
          <IconGlobe size={22} />
        </span>
        <p className="mt-4 text-[15px] font-semibold text-ink">
          {count > 0 ? `${count} ${count === 1 ? "empresa" : "empresas"} em ${city} – ${state}` : "Escolha uma empresa na lista"}
        </p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
          Clique numa empresa para ver a ficha com telefone, horário e o link para abrir no Google Maps.
        </p>
      </div>
    </div>
  );
}

/* --------------------- Barra de oportunidades --------------------- */

/** Proporção de oportunidades na busca atual, pelo critério do que a pessoa vende. */
function OpportunityBar({ total, count, label, segment }: { total: number; count: number; label: string; segment?: Segment }) {
  const share = total ? count / total : 0;
  return (
    <div className="border-b border-line bg-surface px-4 py-3 sm:px-5">
      <p className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-ink-soft">
          <span className="text-[15px] font-semibold tabular-nums text-signal">{count}</span> de{" "}
          <span className="tabular-nums">{total}</span> {segment ? segment.toLowerCase() : "empresas"} {label}
        </span>
        <span className="text-[12px] tabular-nums text-muted">{Math.round(share * 100)}%</span>
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper" aria-hidden="true">
        <div className="share-fill h-full rounded-full bg-signal shadow-[0_0_10px_var(--color-signal)]" style={{ transform: `scaleX(${share})` }} />
      </div>
    </div>
  );
}
