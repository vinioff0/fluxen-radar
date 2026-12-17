"use client";

import { useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { DEMO_VIDEO } from "./demo-config";
import { DEMO_CITY, DEMO_FEATURED_ID, DEMO_MESSAGE, DEMO_PLACES, DEMO_SEGMENT, DEMO_SEGMENTS, DEMO_STEPS } from "./demo-data";

/**
 * Demonstração do hero: reproduz o Radar de hoje (tema escuro, varredura, pinos ciano) com dados fictícios.
 * O momento principal é a varredura: cada pino acende no instante em que o feixe passa por ele.
 */

const STEP_MS = 4200;
const LAST_STEP = DEMO_STEPS.length - 1;
/** volta completa do feixe (igual a .scan-beam em globals.css) */
const SWEEP_MS = 2400;
/** largura/altura da área do mapa, para calcular o ângulo de cada pino em relação ao centro */
const MAP_ASPECT = 1.55;

const WITHOUT_SITE = DEMO_PLACES.filter((p) => !p.hasSite).length;
const SHARE = WITHOUT_SITE / DEMO_PLACES.length;

/** Atraso para o pino acender quando o feixe (que começa no topo e gira no sentido horário) passar por ele. */
function sweepDelay(x: number, y: number) {
  const dx = (x - 50) * MAP_ASPECT;
  const dy = y - 50;
  const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return Math.round((((deg + 360) % 360) / 360) * SWEEP_MS);
}

function subscribeReducedMotion(callback: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
}

export function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

/* ---------------------------------------------------------------- */

export function ProductDemo() {
  return DEMO_VIDEO.src ? <DemoVideo src={DEMO_VIDEO.src} /> : <IllustratedDemo />;
}

function DemoNotice() {
  return (
    <p className="mt-6 text-center text-[13px] text-haze/80">
      Demonstração ilustrativa. Empresas e bairros são fictícios.
    </p>
  );
}

/* ------------------------- Vídeo real ---------------------------- */

function DemoVideo({ src }: { src: string }) {
  const reducedMotion = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  function toggle() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  }

  return (
    <figure className="relative">
      <div className="overflow-hidden rounded-[22px] border border-white/10 bg-night-2 p-1.5 shadow-[0_50px_100px_-40px_rgba(0,0,0,0.9)]">
        <video
          ref={videoRef}
          className="block aspect-[16/10] w-full rounded-[16px] object-cover"
          src={src}
          poster={DEMO_VIDEO.poster ?? undefined}
          autoPlay={!reducedMotion}
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={DEMO_VIDEO.label}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
      </div>
      <PlayPauseButton playing={playing} onClick={toggle} className="absolute bottom-5 right-5 bg-night/80 text-white backdrop-blur hover:bg-night" />
      <figcaption className="sr-only">{DEMO_VIDEO.label}</figcaption>
    </figure>
  );
}

/* -------------------- Demonstração ilustrativa ------------------- */

function IllustratedDemo() {
  const reducedMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [touched, setTouched] = useState(false);

  // Com movimento reduzido, a demonstração começa parada na tela completa.
  const staticMode = reducedMotion && !touched;
  const current = staticMode ? LAST_STEP : step;
  const isPlaying = staticMode ? false : playing;

  function advance() {
    if (step === LAST_STEP) {
      setStep(0);
      setCycle((c) => c + 1);
    } else {
      setStep((s) => s + 1);
    }
  }

  function goTo(index: number) {
    setTouched(true);
    setStep(index);
    setCycle((c) => c + 1);
  }

  function togglePlay() {
    setTouched(true);
    setPlaying(!isPlaying);
  }

  return (
    <figure className="relative">
      <figcaption className="sr-only">
        Demonstração ilustrativa do Fluxen Radar com dados fictícios: a pessoa escolhe Florianópolis e o segmento
        restaurantes; o radar varre o mapa e acende 20 empresas, 11 delas sem site; por fim, a IA escreve a primeira
        mensagem para uma delas, pronta para abrir no WhatsApp.
      </figcaption>

      <div className="rounded-[26px] border border-white/10 bg-white/[0.03] p-1.5 shadow-[0_60px_120px_-50px_rgba(0,0,0,0.95)] sm:p-2">
        <div
          aria-hidden="true"
          className={`cabine relative overflow-hidden rounded-[20px] bg-night text-ink ${isPlaying ? "" : "demo-paused"}`}
        >
          <AppBar />
          <div className="grid lg:h-[560px] lg:grid-cols-[300px_minmax(0,1fr)]">
            <MapPanel step={current} cycle={cycle} />
            <SidePanel step={current} cycle={cycle} />
          </div>
          {current === LAST_STEP && <MessageSheet key={cycle} animate={!staticMode} />}
        </div>
      </div>

      {/* Capítulos + controle */}
      <div className="mt-6 flex items-start gap-4 sm:gap-6">
        <PlayPauseButton
          playing={isPlaying}
          onClick={togglePlay}
          className="border border-white/15 text-white hover:border-white/30 hover:bg-white/[0.06]"
        />
        <ol className="grid min-w-0 flex-1 grid-cols-4 gap-2.5 sm:gap-6">
          {DEMO_STEPS.map((item, index) => {
            const state = index < current ? "done" : index === current ? "active" : "next";
            return (
              <li key={item.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => goTo(index)}
                  aria-current={state === "active" ? "step" : undefined}
                  className="group block w-full rounded-sm text-left"
                >
                  <span className="relative block h-0.5 overflow-hidden rounded-full bg-white/12 transition-colors group-hover:bg-white/25">
                    {state === "done" && <span className="absolute inset-0 bg-white/55" />}
                    {state === "active" && (
                      <span
                        key={`${cycle}-${index}`}
                        className={`absolute inset-0 bg-blue-bright ${staticMode ? "" : "demo-progress"}`}
                        style={{ ["--demo-step-ms" as string]: `${STEP_MS}ms`, animationPlayState: isPlaying ? "running" : "paused" }}
                        onAnimationEnd={advance}
                      />
                    )}
                  </span>
                  <span
                    className={`mt-3 block truncate text-xs font-medium transition-colors duration-200 sm:text-sm ${
                      state === "active" ? "text-white" : "text-haze group-hover:text-white"
                    }`}
                  >
                    {item.label}
                  </span>
                  <span className="mt-0.5 hidden text-[13px] leading-snug text-haze/75 md:block">{item.caption}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <DemoNotice />
    </figure>
  );
}

/* --------------------------- Partes ------------------------------ */

function PlayPauseButton({ playing, onClick, className = "" }: { playing: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={playing ? "Pausar demonstração" : "Reproduzir demonstração"}
      className={`flex size-10 shrink-0 items-center justify-center rounded-full transition-[background-color,border-color,transform] duration-200 active:scale-95 ${className}`}
    >
      {playing ? (
        <svg viewBox="0 0 16 16" className="size-3.5" fill="currentColor" aria-hidden="true">
          <rect x="3.5" y="2.5" width="3" height="11" rx="1" />
          <rect x="9.5" y="2.5" width="3" height="11" rx="1" />
        </svg>
      ) : (
        <svg viewBox="0 0 16 16" className="ml-0.5 size-3.5" fill="currentColor" aria-hidden="true">
          <path d="M4 2.8v10.4a.8.8 0 0 0 1.2.7l8.4-5.2a.8.8 0 0 0 0-1.4L5.2 2.1A.8.8 0 0 0 4 2.8Z" />
        </svg>
      )}
    </button>
  );
}

function AppBar() {
  return (
    <div className="flex h-11 items-center justify-between border-b border-line bg-surface px-4">
      <div className="flex min-w-0 items-center gap-2.5 text-[13px]">
        <span className="flex size-5 items-center justify-center rounded-md bg-blue">
          <span className="size-1.5 rounded-full bg-white" />
        </span>
        <span className="font-semibold text-ink">Radar</span>
        <span className="text-line-strong">/</span>
        <span className="truncate text-muted">{DEMO_CITY}</span>
      </div>
      <span className="rounded-full border border-dashed border-line-strong px-2.5 py-1 text-[11px] font-medium text-ink-soft">Dados fictícios</span>
    </div>
  );
}

/** Ruas e água desenhadas à mão: só um fundo de mapa ilustrativo (a demo não usa dados do Google). */
function MapArt() {
  return (
    <svg viewBox="0 0 155 100" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true">
      <rect width="155" height="100" fill="#071029" />
      {/* baía */}
      <path d="M0 0h30c-6 14 4 22-2 34s-14 20-10 34 12 20 6 32H0Z" fill="#040a1c" />
      <path d="M155 0h-22c4 12-6 22 0 36s14 18 8 34-10 22-4 30h18Z" fill="#040a1c" />
      <g stroke="#14224d" strokeLinecap="round" fill="none">
        <path d="M30 48 C 60 44, 90 52, 140 40" strokeWidth="2.4" />
        <path d="M62 0 C 66 30, 70 60, 82 100" strokeWidth="2.4" />
        <path d="M36 20 C 70 26, 100 18, 136 26" strokeWidth="1.4" />
        <path d="M34 72 C 70 66, 104 78, 140 70" strokeWidth="1.4" />
        <path d="M96 0 C 92 40, 104 70, 100 100" strokeWidth="1.4" />
        <path d="M44 0 C 50 34, 40 64, 52 100" strokeWidth="1" />
        <path d="M118 6 C 112 40, 124 66, 118 96" strokeWidth="1" />
        <path d="M10 46 L 34 50" strokeWidth="2.4" />
      </g>
    </svg>
  );
}

function MapPanel({ step, cycle }: { step: number; cycle: number }) {
  const scanning = step === 1;
  const showPins = step >= 1;
  const onlyWithout = step >= 2;
  const featured = step === LAST_STEP;

  return (
    <div className="map-dark relative h-72 overflow-hidden sm:h-96 lg:order-2 lg:h-auto">
      <MapArt />

      {scanning && (
        <div key={`scan-${cycle}`} className="scan-layer">
          <div className="scan-beam" />
          {[0, 800, 1600].map((d) => (
            <div key={d} className="scan-ring" style={{ ["--d" as string]: `${d}ms`, width: "90%", height: "auto", aspectRatio: "1" }} />
          ))}
        </div>
      )}

      {showPins &&
        DEMO_PLACES.map((p) => {
          const delay = step === 1 ? sweepDelay(p.x, p.y) : 0;
          const dim = onlyWithout && p.hasSite;
          const selected = featured && p.id === DEMO_FEATURED_ID;
          return (
            <span
              key={`${cycle}-${step === 1 ? "s" : "f"}-${p.id}`}
              className="absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-500"
              style={{ left: `${p.x}%`, top: `${p.y}%`, opacity: dim ? 0.18 : 1, zIndex: selected ? 3 : 2 }}
            >
              <span
                className={`gpin ${p.hasSite ? "gpin-has-site" : ""} ${selected ? "gpin-selected" : ""}`}
                style={{ ["--d" as string]: `${delay}ms` } as CSSProperties}
              >
                <span className="gpin-dot" />
                {selected && <span className="gpin-label">{p.name}</span>}
              </span>
            </span>
          );
        })}

      {/* cartão da região, como no app */}
      <div className="glass-dark absolute left-3 top-3 z-10 flex items-center gap-2.5 rounded-2xl py-2 pl-2 pr-3.5 text-white">
        <span className="flex size-8 items-center justify-center rounded-xl bg-blue/25 text-blue-bright">
          <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M10 17s5.5-4.6 5.5-9A5.5 5.5 0 0 0 4.5 8c0 4.4 5.5 9 5.5 9Z" strokeLinejoin="round" />
            <circle cx="10" cy="8" r="2" />
          </svg>
        </span>
        <div>
          <p className="text-[12.5px] font-semibold leading-tight">{DEMO_CITY}</p>
          <p className="mt-0.5 text-[11.5px] leading-tight text-haze">
            {step === 0 ? "Escolha um segmento" : step === 1 ? "Procurando restaurantes…" : `${DEMO_PLACES.length} empresas, ${WITHOUT_SITE} sem site`}
          </p>
        </div>
      </div>

      <div className="glass-dark absolute bottom-3 right-3 z-10 flex items-center gap-3 rounded-xl px-3 py-2 text-[11px] text-haze">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-signal shadow-[0_0_8px_var(--color-signal)]" />
          Sem site
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full border border-haze" />
          Tem site
        </span>
      </div>
    </div>
  );
}

function SidePanel({ step, cycle }: { step: number; cycle: number }) {
  const typing = step === 0;
  const results = step >= 2;
  const list = DEMO_PLACES.filter((p) => !p.hasSite);
  return (
    <div className="flex min-h-0 flex-col border-t border-line bg-surface lg:order-1 lg:border-r lg:border-t-0">
      <div className="space-y-3 p-4">
        <div>
          <p className="text-[11.5px] font-medium text-ink-soft">Cidade</p>
          <div
            className={`mt-1.5 flex items-center gap-2 rounded-xl border bg-surface px-3 py-2.5 transition-[border-color,box-shadow] duration-300 ${
              typing ? "border-blue shadow-[0_0_0_3px_var(--color-blue-tint)]" : "border-line"
            }`}
          >
            <span className="relative min-w-0 flex-1 truncate text-[13px] font-medium text-ink">
              <span key={cycle} className={typing ? "demo-typing inline-block" : "inline-block"} style={typing ? { ["--d" as string]: "200ms" } : undefined}>
                {DEMO_CITY}
              </span>
            </span>
          </div>
        </div>
        <div>
          <p className="text-[11.5px] font-medium text-ink-soft">Segmento</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {DEMO_SEGMENTS.map((s, i) => {
              const on = s === DEMO_SEGMENT && step > 0;
              const picking = s === DEMO_SEGMENT && typing;
              return (
                <span
                  key={`${cycle}-${s}`}
                  className={`rounded-[9px] border px-2 py-1 text-[11.5px] font-medium transition-[background-color,border-color,color] duration-300 ${
                    on ? "border-blue bg-blue text-white" : picking ? "demo-pick border-line text-ink-soft" : "border-line text-ink-soft"
                  } ${i > 2 ? "hidden sm:inline-block" : ""}`}
                >
                  {s}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* barra de oportunidades */}
      <div className="border-y border-line px-4 py-3">
        {results ? (
          <div key={`bar-${cycle}`} className="demo-rise">
            <p className="flex items-baseline justify-between text-[12.5px] text-ink-soft">
              <span>
                <span className="text-[15px] font-semibold tabular-nums text-signal">{WITHOUT_SITE}</span> de {DEMO_PLACES.length} restaurantes sem site
              </span>
              <span className="tabular-nums text-muted">{Math.round(SHARE * 100)}%</span>
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-paper">
              <div className="demo-fill h-full rounded-full bg-signal shadow-[0_0_10px_var(--color-signal)]" style={{ ["--share" as string]: SHARE }} />
            </div>
            <p className="mt-2.5 flex items-center gap-2 text-[12px] text-ink">
              <span className="relative inline-flex h-4 w-7 items-center rounded-full bg-blue">
                <span className="absolute right-0.5 size-3 rounded-full bg-white" />
              </span>
              Só empresas sem site
            </p>
          </div>
        ) : (
          <p className="text-[12.5px] text-muted">{step === 1 ? "Buscando no Google Maps…" : "Escolha cidade e segmento para buscar."}</p>
        )}
      </div>

      <ul className="min-h-0 flex-1 space-y-1 overflow-hidden px-2 py-2">
        {results
          ? list.slice(0, 6).map((p, i) => {
              const selected = step === LAST_STEP && p.id === DEMO_FEATURED_ID;
              return (
                <li
                  key={`${cycle}-${p.id}`}
                  className={`demo-rise flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
                    selected ? "border-blue/60 bg-blue-tint" : "border-transparent"
                  } ${i > 2 ? "hidden lg:flex" : ""}`}
                  style={{ animationDelay: `${i * 70}ms` }}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-ink">{p.name}</span>
                    <span className="block truncate text-[11.5px] text-muted">{p.district}</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded bg-signal/12 px-1.5 py-px text-[10.5px] font-medium text-signal">
                    <span className="size-1.5 rounded-full bg-signal" />
                    Sem site
                  </span>
                </li>
              );
            })
          : [0, 1, 2].map((i) => (
              <li key={i} className="flex items-center gap-3 px-2.5 py-2.5">
                <span className={`size-8 rounded-lg bg-paper ${step === 1 ? "animate-pulse" : ""}`} />
                <span className="flex-1 space-y-1.5">
                  <span className={`block h-2 w-3/4 rounded-full bg-paper ${step === 1 ? "animate-pulse" : ""}`} />
                  <span className={`block h-2 w-1/2 rounded-full bg-paper ${step === 1 ? "animate-pulse" : ""}`} />
                </span>
              </li>
            ))}
      </ul>
    </div>
  );
}

function MessageSheet({ animate }: { animate: boolean }) {
  const place = DEMO_PLACES.find((p) => p.id === DEMO_FEATURED_ID)!;
  return (
    <div className="panel-glass demo-rise absolute inset-x-3 bottom-3 z-20 rounded-2xl p-4 lg:inset-x-auto lg:bottom-4 lg:right-4 lg:top-[60px] lg:w-[340px] lg:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[17px] font-semibold leading-tight tracking-tight text-ink">{place.name}</p>
          <p className="mt-1 text-[12px] text-muted">
            Restaurantes · {place.district} · <span className="font-medium text-signal">Sem site</span>
          </p>
        </div>
        <span className="shrink-0 rounded-md border border-blue/40 bg-blue-tint px-2 py-1 text-[11px] font-medium text-blue-ink">Salvo nos leads</span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-[12px] font-semibold">
        <span className="flex h-8 items-center justify-center rounded-lg border border-line text-ink">Outra com IA</span>
        <span className="flex h-8 items-center justify-center rounded-lg border border-line text-ink-soft">Mensagem pronta</span>
      </div>

      <p className="mt-2.5 whitespace-pre-line rounded-xl border border-line bg-surface px-3 py-2.5 text-[12px] leading-relaxed text-ink">
        <span className={animate ? "demo-reveal block" : "block"}>{DEMO_MESSAGE}</span>
      </p>

      <div className="mt-2.5 grid grid-cols-2 gap-2 text-[12.5px] font-semibold">
        <span className="flex h-9 items-center justify-center rounded-lg border border-line text-ink">Copiar</span>
        <span className="flex h-9 items-center justify-center rounded-lg bg-whatsapp text-white">Abrir no WhatsApp</span>
      </div>
    </div>
  );
}
