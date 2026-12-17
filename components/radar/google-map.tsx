"use client";

import { useEffect, useRef, useState } from "react";
import type { Company } from "./data";
import { isOpportunity } from "@/lib/offers";
import { useOfferKind } from "./offer-kind-store";

/**
 * Mapa do Google com os resultados do Radar.
 * Os termos do Google só permitem exibir dados do Places num mapa do Google: por isso este mapa,
 * e não o ilustrativo, é usado com a fonte real.
 *
 * Usa uma chave SÓ DE NAVEGADOR (NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY), separada da chave do servidor,
 * restrita por site (localhost e o seu domínio) e só à Maps JavaScript API.
 */

export const MAPS_BROWSER_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY ?? "";
/** Map ID do Google Cloud (estilo do mapa). DEMO_MAP_ID serve para testes. */
const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";

const BRASIL = { lat: -14.2, lng: -51.9 };

/* --------- Tipos mínimos da Maps JavaScript API (sem dependência extra) --------- */

type LatLng = { lat: number; lng: number };
type Listener = { remove(): void };
type GMap = {
  fitBounds(bounds: GBounds, padding?: number | Record<string, number>): void;
  panTo(c: LatLng): void;
  panBy(x: number, y: number): void;
  setZoom(z: number): void;
  getZoom(): number | undefined;
};
type GBounds = { extend(p: LatLng): void };
type GMarker = {
  map: GMap | null;
  zIndex: number | null;
  addListener(event: string, fn: () => void): Listener;
};
type Libs = {
  Map: new (el: HTMLElement, opts: Record<string, unknown>) => GMap;
  AdvancedMarkerElement: new (opts: Record<string, unknown>) => GMarker;
  LatLngBounds: new () => GBounds;
};
type MapsGlobal = { importLibrary(name: string): Promise<Record<string, unknown>> };
type WindowWithMaps = Window & {
  google?: { maps?: MapsGlobal };
  __fluxenMapsReady?: () => void;
  gm_authFailure?: () => void;
};

let loading: Promise<Libs> | null = null;
const authListeners = new Set<() => void>();

function loadGoogleMaps(key: string): Promise<Libs> {
  if (loading) return loading;
  loading = new Promise<Libs>((resolve, reject) => {
    const w = window as WindowWithMaps;
    // O Google chama esta função quando a chave é recusada (domínio não autorizado, API desativada…).
    w.gm_authFailure = () => authListeners.forEach((fn) => fn());
    const ready = async () => {
      try {
        const maps = w.google!.maps!;
        const [m, marker, core] = await Promise.all([
          maps.importLibrary("maps"),
          maps.importLibrary("marker"),
          maps.importLibrary("core"),
        ]);
        resolve({ Map: m.Map, AdvancedMarkerElement: marker.AdvancedMarkerElement, LatLngBounds: core.LatLngBounds } as Libs);
      } catch (err) {
        loading = null;
        reject(err);
      }
    };
    if (w.google?.maps?.importLibrary) return void ready();
    w.__fluxenMapsReady = ready;
    const params = new URLSearchParams({
      key,
      v: "weekly",
      loading: "async",
      callback: "__fluxenMapsReady",
      language: "pt-BR",
      region: "BR",
    });
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("Não foi possível carregar o Google Maps."));
    };
    document.head.append(script);
  });
  return loading;
}

/* ------------------------------ Pino ------------------------------ */

function pinElement(c: Company, delayMs: number) {
  const el = document.createElement("div");
  el.className = "gpin";
  if (c.flags?.closed) el.classList.add("gpin-closed");
  el.style.setProperty("--d", `${delayMs}ms`);
  const dot = document.createElement("span");
  dot.className = "gpin-dot";
  const label = document.createElement("span");
  label.className = "gpin-label";
  label.textContent = c.name;
  el.append(label, dot);
  return el;
}

/** Estado visual dos pinos (fora do componente: o marcador é um objeto do Google, mutável por natureza). */
function paintPins(
  entries: Map<string, { marker: GMarker; el: HTMLElement }>,
  selectedId: string | null,
  hoveredId: string | null,
  savedIds: Set<string>,
) {
  for (const [id, { marker, el }] of entries) {
    el.classList.toggle("gpin-selected", id === selectedId);
    el.classList.toggle("gpin-hover", id === hoveredId && id !== selectedId);
    el.classList.toggle("gpin-saved", savedIds.has(id));
    marker.zIndex = id === selectedId ? 1000 : id === hoveredId ? 999 : null;
  }
}

/* ------------------------------ Mapa ------------------------------ */

type Props = {
  companies: Company[];
  selectedId: string | null;
  hoveredId: string | null;
  savedIds: Set<string>;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  /** busca em andamento: mostra a varredura do radar */
  searching: boolean;
  /** muda quando a busca muda (cidade, segmento): o mapa reenquadra os pinos */
  fitKey: string;
  /** aviso no lugar dos pinos (sem cidade, sem segmento, erro…) */
  emptyMessage?: { title: string; text: string };
  /** texto da varredura, ex.: "Procurando restaurantes em Palhoça" */
  scanLabel?: string;
  /** ficha aberta à direita (desktop): a empresa escolhida é centralizada na área livre */
  sheetOpen?: boolean;
};

export function GoogleMap({ companies, selectedId, hoveredId, savedIds, onSelect, onHover, searching, fitKey, emptyMessage, scanLabel, sheetOpen }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [libs, setLibs] = useState<Libs | null>(null);
  const [map, setMap] = useState<GMap | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const markers = useRef(new Map<string, { marker: GMarker; el: HTMLElement; listeners: Listener[] }>());
  const fitted = useRef<string | null>(null);
  const callbacks = useRef({ onSelect, onHover });
  useEffect(() => {
    callbacks.current = { onSelect, onHover };
  });

  // Carrega a API e cria o mapa uma vez.
  useEffect(() => {
    if (!MAPS_BROWSER_KEY) return;
    let alive = true;
    const onAuth = () => alive && setFailure("O Google recusou a chave do mapa. Confira as restrições da chave de navegador.");
    authListeners.add(onAuth);
    loadGoogleMaps(MAPS_BROWSER_KEY).then(
      (l) => {
        if (!alive || !boxRef.current) return;
        setLibs(l);
        setMap(
          new l.Map(boxRef.current, {
            center: BRASIL,
            zoom: 4,
            mapId: MAP_ID,
            // Tema escuro nativo do Google. Com um Map ID próprio, o estilo do Cloud Console prevalece.
            colorScheme: "DARK",
            backgroundColor: "#07102a",
            disableDefaultUI: true,
            zoomControl: true,
            clickableIcons: false,
            gestureHandling: "greedy",
          }),
        );
      },
      (err: unknown) => alive && setFailure(err instanceof Error ? err.message : "Falha ao carregar o mapa."),
    );
    return () => {
      alive = false;
      authListeners.delete(onAuth);
    };
  }, []);

  // Sincroniza os pinos com a lista: remove os que saíram, cria os novos com entrada escalonada.
  useEffect(() => {
    if (!map || !libs) return;
    const current = markers.current;
    const wanted = new Map(companies.filter((c) => c.lat !== undefined && c.lng !== undefined).map((c) => [c.id, c]));

    for (const [id, m] of current) {
      if (!wanted.has(id)) {
        m.listeners.forEach((l) => l.remove());
        m.marker.map = null;
        current.delete(id);
      }
    }
    let i = 0;
    for (const [id, c] of wanted) {
      if (current.has(id)) continue;
      const el = pinElement(c, Math.min(i++, 24) * 45);
      const marker = new libs.AdvancedMarkerElement({
        map,
        position: { lat: c.lat!, lng: c.lng! },
        content: el,
        title: c.name,
        gmpClickable: true,
      });
      const listeners = [marker.addListener("gmp-click", () => callbacks.current.onSelect(id))];
      el.addEventListener("mouseenter", () => callbacks.current.onHover(id));
      el.addEventListener("mouseleave", () => callbacks.current.onHover(null));
      current.set(id, { marker, el, listeners });
    }

    // Reenquadra quando a busca muda (não a cada "carregar mais" ou filtro).
    if (wanted.size > 0 && fitted.current !== fitKey) {
      fitted.current = fitKey;
      const bounds = new libs.LatLngBounds();
      wanted.forEach((c) => bounds.extend({ lat: c.lat!, lng: c.lng! }));
      map.fitBounds(bounds, { top: 90, right: 60, bottom: 60, left: 60 });
      if (wanted.size === 1) map.setZoom(15);
    }
  }, [companies, map, libs, fitKey]);

  // Estado visual: selecionado, sob o mouse, salvo.
  useEffect(() => {
    paintPins(markers.current, selectedId, hoveredId, savedIds);
  }, [selectedId, hoveredId, savedIds, companies]);

  // Pino aceso (ciano) = oportunidade para o que a pessoa vende; apagado = não é.
  // "gpin-has-site" é o nome antigo da classe do pino apagado (globals.css).
  const offerKind = useOfferKind();
  useEffect(() => {
    const byId = new Map(companies.map((c) => [c.id, c]));
    for (const [id, { el }] of markers.current) {
      const c = byId.get(id);
      el.classList.toggle("gpin-has-site", !!c && !c.flags?.closed && !isOpportunity(offerKind, c));
    }
  }, [companies, offerKind, map, libs]);

  // Leva o mapa até a empresa escolhida na lista.
  useEffect(() => {
    if (!map || !selectedId) return;
    const c = companies.find((x) => x.id === selectedId);
    if (c?.lat !== undefined && c.lng !== undefined) {
      if ((map.getZoom() ?? 0) < 14) map.setZoom(15);
      map.panTo({ lat: c.lat, lng: c.lng });
      // No desktop a ficha cobre ~400px à direita: desloca o mapa para o pino ficar na área visível.
      if (sheetOpen && window.matchMedia("(min-width: 1024px)").matches) map.panBy(200, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, map]);

  // Remove tudo ao desmontar.
  useEffect(() => {
    const current = markers.current;
    return () => {
      for (const m of current.values()) {
        m.listeners.forEach((l) => l.remove());
        m.marker.map = null;
      }
      current.clear();
    };
  }, []);

  if (!MAPS_BROWSER_KEY || failure) {
    return (
      <div className="flex h-full items-center justify-center bg-night px-8">
        <div className="max-w-sm text-center">
          <p className="text-[15px] font-semibold text-white">{failure ? "O mapa não carregou" : "Mapa ainda não configurado"}</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-haze">
            {failure ??
              "Adicione NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY ao .env.local e reinicie o servidor. A lista e as fichas continuam funcionando."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="map-dark relative h-full w-full bg-night">
      <div ref={boxRef} className="h-full w-full" aria-label="Mapa do Google com as empresas encontradas" />
      {(searching || !map) && (
        <div className="scan-layer" aria-hidden="true">
          <div className="scan-beam" />
          <div className="scan-ring" />
          <div className="scan-ring" style={{ ["--d" as string]: "800ms" }} />
          <div className="scan-ring" style={{ ["--d" as string]: "1600ms" }} />
        </div>
      )}
      {searching && scanLabel && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-4">
          <p role="status" className="glass-dark pop flex items-center gap-2.5 rounded-full py-2 pl-3 pr-4 text-[13px] font-medium text-white">
            <span className="relative flex size-2.5">
              <span className="absolute inset-0 animate-ping rounded-full bg-blue-bright/70 motion-reduce:hidden" />
              <span className="relative size-2.5 rounded-full bg-blue-bright" />
            </span>
            {scanLabel}
          </p>
        </div>
      )}
      {!searching && map && emptyMessage && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-4">
          <div role="status" className="glass-dark pop max-w-sm rounded-2xl px-5 py-4 text-center">
            <p className="text-[14px] font-semibold text-white">{emptyMessage.title}</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-haze">{emptyMessage.text}</p>
          </div>
        </div>
      )}
    </div>
  );
}
