"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { dueLeads, FINAL_STATUSES, LEAD_STATUSES, useSavedLeads, type LeadStatus, type SavedLead } from "@/components/radar/leads-store";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { IconCheck } from "@/components/radar/icons";
import { useUsage } from "@/components/radar/usage-store";
import { hasResults, nextPlan } from "@/lib/plans";

/**
 * Página Resultados: o que a pessoa já fez no Radar.
 * - Leads, status e contatos: do mesmo armazenamento da página Leads.
 * - Buscas e mensagens com IA por semana: tabelas search_usage e ai_generations
 *   (RLS: cada conta só lê as próprias linhas).
 */

const WEEKS = 8;
const DAY = 86_400_000;

type Activity = { now: number; searches: string[]; ai: string[] };
type Metric = "buscas" | "leads" | "ia";

const METRICS: { id: Metric; label: string; noun: [string, string] }[] = [
  { id: "buscas", label: "Buscas", noun: ["busca", "buscas"] },
  { id: "leads", label: "Leads salvos", noun: ["lead salvo", "leads salvos"] },
  { id: "ia", label: "Mensagens com IA", noun: ["mensagem com IA", "mensagens com IA"] },
];

const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" });
const plural = (n: number, [one, many]: [string, string]) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;

async function loadActivity(): Promise<Activity> {
  if (!supabaseConfigured) return { now: Date.now(), searches: [], ai: [] };
  const since = new Date(Date.now() - (WEEKS * 7 + 7) * DAY).toISOString();
  const db = supabase();
  const [s, a] = await Promise.all([
    db.from("search_usage").select("created_at").gte("created_at", since).limit(5000),
    db.from("ai_generations").select("created_at").gte("created_at", since).limit(5000),
  ]);
  if (s.error) console.error("[resultados] buscas:", s.error.message);
  if (a.error) console.error("[resultados] IA:", a.error.message);
  return {
    now: Date.now(),
    searches: (s.data ?? []).map((r) => r.created_at as string),
    ai: (a.data ?? []).map((r) => r.created_at as string),
  };
}

/** Segunda-feira 00:00 (hora local) da semana de `t`. */
function weekStart(t: number) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

function buckets(now: number, dates: string[]) {
  const first = weekStart(now) - (WEEKS - 1) * 7 * DAY;
  const weeks = Array.from({ length: WEEKS }, (_, i) => ({ start: first + i * 7 * DAY, count: 0 }));
  for (const iso of dates) {
    const t = new Date(iso).getTime();
    if (t < first) continue;
    const i = Math.floor((weekStart(t) - first) / (7 * DAY));
    if (weeks[i]) weeks[i].count++;
  }
  return weeks;
}

function topOf(leads: SavedLead[], pick: (l: SavedLead) => string | undefined, max = 5) {
  const map = new Map<string, number>();
  for (const l of leads) {
    const key = pick(l);
    if (key) map.set(key, (map.get(key) ?? 0) + 1);
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, max);
}

export function ResultsView() {
  const leads = useSavedLeads();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [metric, setMetric] = useState<Metric>("buscas");

  useEffect(() => {
    let alive = true;
    loadActivity()
      .then((a) => alive && setActivity(a))
      .catch(() => alive && setActivity({ now: Date.now(), searches: [], ai: [] }));
    return () => {
      alive = false;
    };
  }, []);

  const byStatus = new Map<LeadStatus, number>(LEAD_STATUSES.map((s) => [s, 0]));
  for (const l of leads) byStatus.set(l.status, (byStatus.get(l.status) ?? 0) + 1);
  const contacts = leads.reduce((sum, l) => sum + (l.contacts ?? 0), 0);
  const contacted = leads.filter((l) => (l.contacts ?? 0) > 0 || l.status !== "A contatar").length;
  const closed = byStatus.get("Fechado") ?? 0;
  const closeRate = contacted > 0 ? Math.round((closed / contacted) * 100) : null;
  const due = dueLeads(leads).length;
  const open = leads.filter((l) => !FINAL_STATUSES.includes(l.status)).length;

  const segments = topOf(leads, (l) => l.company?.segment ?? l.context?.segment);
  const cities = topOf(leads, (l) => {
    const city = l.company?.city ?? l.context?.city;
    const uf = l.company?.state ?? l.context?.uf;
    return city ? (uf ? `${city} (${uf})` : city) : undefined;
  });

  const searches8 = activity ? buckets(activity.now, activity.searches).reduce((s, w) => s + w.count, 0) : null;

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <header className="flex h-16 items-center border-b border-line bg-surface px-4 sm:px-6">
        <h1 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Resultados</h1>
      </header>

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        {leads.length === 0 && activity && activity.searches.length === 0 ? (
          <div className="rounded-3xl border border-line bg-surface px-6 py-12 text-center">
            <p className="text-[20px] font-semibold tracking-[-0.02em] text-ink">Ainda não há nada para analisar.</p>
            <p className="mx-auto mt-2 max-w-[48ch] text-[14.5px] leading-relaxed text-ink-soft">
              Faça uma busca no Radar e salve as empresas que quiser abordar. Seus números aparecem aqui.
            </p>
            <Link
              href="/radar"
              className="mt-6 inline-flex h-11 items-center rounded-xl bg-blue px-5 text-[15px] font-semibold text-white hover:bg-blue-strong"
            >
              Ir para o Radar
            </Link>
          </div>
        ) : null}

        <section aria-labelledby="resumo-titulo">
          <h2 id="resumo-titulo" className="sr-only">
            Resumo
          </h2>
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label={`Buscas nas últimas ${WEEKS} semanas`} value={searches8} />
            <Tile label="Leads salvos" value={leads.length} note={open > 0 ? `${open} em andamento` : undefined} />
            <Tile label="Contatos pelo WhatsApp" value={contacts} note={contacted > 0 ? `${contacted} empresas abordadas` : undefined} />
            <Tile
              label="Negócios fechados"
              value={closed}
              note={closeRate !== null ? `${closeRate}% das empresas abordadas` : "Marque como Fechado nos leads"}
            />
          </dl>
          {due > 0 && (
            <p className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-signal/40 bg-signal/10 px-4 py-3 text-[14px] text-ink">
              <span>
                {due === 1 ? "1 empresa espera" : `${due} empresas esperam`} seu retorno hoje.
              </span>
              <Link href="/leads" className="font-semibold text-blue-ink underline-offset-4 hover:underline">
                Ver em Leads
              </Link>
            </p>
          )}
        </section>

        <WeeklyChart activity={activity} leads={leads} metric={metric} onMetric={setMetric} />

        <section aria-labelledby="funil-titulo" className="rounded-3xl border border-line bg-surface p-5 sm:p-7">
          <h2 id="funil-titulo" className="text-[18px] font-semibold tracking-[-0.02em] text-ink">
            Onde estão seus leads
          </h2>
          <p className="mt-1 text-[14px] text-ink-soft">Cada lead pelo status de hoje. Mude o status na página Leads.</p>
          <ul className="mt-6 space-y-3.5">
            {LEAD_STATUSES.map((s) => {
              const n = byStatus.get(s) ?? 0;
              const share = leads.length ? n / leads.length : 0;
              return (
                <li key={s} className="grid grid-cols-[minmax(0,9.5rem)_1fr_auto] items-center gap-3 text-[14px] sm:grid-cols-[11rem_1fr_4rem]">
                  <span className="truncate text-ink">{s}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-paper" aria-hidden="true">
                    <span
                      className={`block h-full rounded-full ${s === "Sem interesse" ? "bg-muted/60" : s === "Fechado" ? "bg-signal" : "bg-blue-bright"}`}
                      style={{ width: `${Math.max(share * 100, n > 0 ? 2 : 0)}%` }}
                    />
                  </span>
                  <span className="text-right tabular-nums text-ink">
                    {n}
                    <span className="sr-only"> {n === 1 ? "lead" : "leads"}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <TopList title="Segmentos com mais leads" empty="Salve leads para ver os segmentos." rows={segments} />
          <TopList title="Cidades com mais leads" empty="Salve leads para ver as cidades." rows={cities} />
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: number | null; note?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <dt className="text-[13px] leading-snug text-muted">{label}</dt>
      <dd className="mt-2 text-[28px] font-semibold leading-none tracking-[-0.03em] text-ink tabular-nums">
        {value === null ? <span className="inline-block h-7 w-12 animate-pulse rounded bg-paper motion-reduce:animate-none" /> : value.toLocaleString("pt-BR")}
      </dd>
      {note && <dd className="mt-2 text-[12.5px] text-muted">{note}</dd>}
    </div>
  );
}

function WeeklyChart({
  activity,
  leads,
  metric,
  onMetric,
}: {
  activity: Activity | null;
  leads: SavedLead[];
  metric: Metric;
  onMetric: (m: Metric) => void;
}) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const info = METRICS.find((m) => m.id === metric)!;
  const dates = !activity ? [] : metric === "buscas" ? activity.searches : metric === "ia" ? activity.ai : leads.map((l) => l.savedAt);
  const weeks = activity ? buckets(activity.now, dates) : [];
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const total = weeks.reduce((s, w) => s + w.count, 0);
  const label = (w: { start: number }, i: number) => (i === weeks.length - 1 ? "Esta semana" : `Semana de ${shortDate.format(w.start)}`);

  return (
    <section aria-labelledby={`${id}-t`} className="rounded-3xl border border-line bg-surface p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id={`${id}-t`} className="text-[18px] font-semibold tracking-[-0.02em] text-ink">
            Sua semana a semana
          </h2>
          <p className="mt-1 text-[14px] text-ink-soft">
            {activity ? `${plural(total, info.noun)} nas últimas ${WEEKS} semanas.` : "Carregando…"}
          </p>
        </div>
        <div role="radiogroup" aria-label="O que mostrar" className="flex flex-wrap gap-1 rounded-xl border border-line bg-paper p-1">
          {METRICS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={metric === m.id}
              onClick={() => onMetric(m.id)}
              className={`h-8 rounded-lg px-3 text-[13.5px] font-medium transition-colors ${
                metric === m.id ? "bg-surface text-ink shadow-[0_1px_3px_rgba(0,0,0,0.25)]" : "text-muted hover:text-ink"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative mt-8 h-48" onMouseLeave={() => setHover(null)}>
        {/* linha de base e linha do maior valor (recessivas) */}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-6 border-t border-line" />
        <div aria-hidden="true" className="absolute inset-x-0 top-0 flex items-center gap-2 text-[11.5px] text-muted tabular-nums">
          <span>{activity ? max : ""}</span>
          <span className="flex-1 border-t border-dashed border-line" />
        </div>
        <ol className="absolute inset-x-0 bottom-0 top-4 grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` }}>
          {(activity ? weeks : Array.from({ length: WEEKS }, (_, i) => ({ start: i, count: 0 }))).map((w, i) => (
            <li key={w.start} className="relative flex h-full flex-col justify-end">
              <button
                type="button"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={activity ? `${label(w, i)}: ${plural(w.count, info.noun)}` : "Carregando"}
                className="group flex h-[calc(100%-1.5rem)] w-full items-end justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-bright"
              >
                <span
                  className={`block w-[min(36px,70%)] rounded-t-[4px] transition-[height,background-color] duration-500 ease-[var(--ease-out-expo)] motion-reduce:transition-none ${
                    activity ? (hover === i ? "bg-signal" : "bg-blue-bright") : "animate-pulse bg-paper motion-reduce:animate-none"
                  }`}
                  style={{ height: activity ? `${w.count === 0 ? 0 : Math.max(3, (w.count / max) * 100)}%` : "30%" }}
                />
              </button>
              <span className="mt-1.5 h-4 truncate text-center text-[11.5px] text-muted" aria-hidden="true">
                {activity ? (i === weeks.length - 1 ? "Agora" : shortDate.format(w.start)) : ""}
              </span>
              {activity && hover === i && (
                <span
                  role="tooltip"
                  className={`pointer-events-none absolute bottom-[calc(100%-0.5rem)] z-10 whitespace-nowrap rounded-lg border border-line-strong bg-night-2 px-2.5 py-1.5 text-[12.5px] text-ink shadow-lg ${
                    i > WEEKS / 2 ? "right-0" : "left-0"
                  }`}
                >
                  <span className="block text-muted">{label(w, i)}</span>
                  <span className="font-semibold tabular-nums">{plural(w.count, info.noun)}</span>
                </span>
              )}
            </li>
          ))}
        </ol>
      </div>

      {activity && (
        <details className="mt-4 text-[13.5px] text-ink-soft">
          <summary className="cursor-pointer rounded text-muted hover:text-ink">Ver em tabela</summary>
          <table className="mt-3 w-full max-w-md text-left tabular-nums">
            <thead>
              <tr className="text-muted">
                <th className="py-1 font-medium">Semana</th>
                <th className="py-1 text-right font-medium">{info.label}</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w, i) => (
                <tr key={w.start} className="border-t border-line">
                  <td className="py-1.5 text-ink">{label(w, i)}</td>
                  <td className="py-1.5 text-right text-ink">{w.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}

function TopList({ title, empty, rows }: { title: string; empty: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <section className="rounded-3xl border border-line bg-surface p-5 sm:p-7">
      <h2 className="text-[16px] font-semibold tracking-[-0.02em] text-ink">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-[14px] text-muted">{empty}</p>
      ) : (
        <ol className="mt-4 space-y-3">
          {rows.map(([name, n]) => (
            <li key={name} className="text-[14px]">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-ink">{name}</span>
                <span className="tabular-nums text-ink">{n}</span>
              </div>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-paper" aria-hidden="true">
                <span className="block h-full rounded-full bg-blue-bright" style={{ width: `${(n / max) * 100}%` }} />
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/* ------------------------- Acesso por plano ------------------------- */

/** Resultados é dos planos pagos: no grátis, mostra o que a página traz e o caminho para assinar. */
export function ResultsPage() {
  const usage = useUsage();
  if (usage.status === "idle" || usage.status === "loading") {
    return (
      <div className="h-full">
        <header className="flex h-16 items-center border-b border-line bg-surface px-4 sm:px-6">
          <h1 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Resultados</h1>
        </header>
        <p role="status" className="px-6 py-10 text-[14px] text-muted">
          Carregando…
        </p>
      </div>
    );
  }
  if (usage.status === "ready" && !hasResults(usage.usage.planId)) return <ResultsLocked />;
  return <ResultsView />;
}

function ResultsLocked() {
  const up = nextPlan("gratis")!;
  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <header className="flex h-16 items-center border-b border-line bg-surface px-4 sm:px-6">
        <h1 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Resultados</h1>
      </header>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
          <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-xl bg-blue-tint text-blue-ink">
            <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="9" width="12" height="8" rx="2" />
              <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
            </svg>
          </span>
          <h2 className="mt-4 text-balance text-[24px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[28px]">
            Resultados é dos planos pagos
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
            Acompanhe sua prospecção semana a semana e veja onde ela rende mais. Disponível no {up.name} e no Pro.
          </p>
          <ul className="mt-5 space-y-2.5 text-[14.5px] text-ink">
            {[
              "Buscas, leads salvos e mensagens com IA das últimas 8 semanas",
              "Funil dos leads: a contatar, em conversa, proposta e fechado",
              "Taxa de fechamento e os segmentos e cidades que mais rendem",
            ].map((t) => (
              <li key={t} className="flex gap-2.5">
                <IconCheck size={17} className="mt-0.5 shrink-0 text-blue-ink" />
                {t}
              </li>
            ))}
          </ul>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/planos"
              className="inline-flex h-11 items-center rounded-xl bg-blue px-5 text-[14px] font-semibold text-white transition-colors hover:bg-blue-strong"
            >
              Ver planos
            </Link>
            <Link href="/leads" className="text-[14px] font-medium text-ink-soft hover:text-ink">
              Ir para os leads
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
