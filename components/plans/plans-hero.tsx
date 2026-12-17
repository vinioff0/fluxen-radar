"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { SEGMENT_SINGULAR } from "@/components/radar/data";
import { IconChevronDown, IconRadar } from "@/components/radar/icons";
import { setTicket, useLastSearch, useTicket } from "@/components/radar/last-search-store";
import { formatPrice, PLANS, type PlanId } from "@/lib/plans";

/**
 * Topo da página Planos: a oportunidade real da última busca ("69 barbearias em Palhoça ainda estão
 * sem site"), a conta de retorno com o preço que a própria pessoa cobra e os planos em lista curta.
 * Nada inventado: os números vêm da busca dela; sem busca, o texto não cita números.
 */
export function PlansHero({ currentPlanId, details }: { currentPlanId?: PlanId; details: ReactNode }) {
  const last = useLastSearch();
  const ticket = useTicket();
  const [open, setOpen] = useState(false);
  const ids = useId();
  const paid = PLANS.filter((p) => p.priceMonthCents > 0);
  const pro = paid[paid.length - 1];

  const noun = last
    ? last.withoutSite === 1
      ? SEGMENT_SINGULAR[last.segment].noun
      : last.segment.toLowerCase()
    : "";
  const monthsOfPro = ticket ? Math.floor((ticket * 100) / pro.priceMonthCents) : 0;

  return (
    <section aria-labelledby={`${ids}-titulo`} className="rounded-3xl border border-line bg-surface p-5 sm:p-8">
      <p className="flex items-center gap-2 text-[13px] font-medium text-blue-ink">
        <IconRadar size={17} />
        {last ? `Sua última busca no Radar · ${last.total} encontrados em ${last.city}` : "O que o Radar acha para você"}
      </p>

      <h2 id={`${ids}-titulo`} className="mt-3 max-w-[23ch] text-balance text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] text-ink sm:text-[44px]">
        {last && last.withoutSite > 0 ? (
          <>
            <span className="text-blue-bright tabular-nums">
              {last.withoutSite} {noun}
            </span>{" "}
            em {last.city} {last.withoutSite === 1 ? "ainda está" : "ainda estão"} sem site.
          </>
        ) : (
          <>
            Cada busca mostra quem <span className="text-blue-bright">precisa do que você vende</span>.
          </>
        )}
      </h2>

      {last && last.withoutSite > 0 ? (
        <div className="mt-4 max-w-[62ch] text-[15.5px] leading-relaxed text-ink-soft">
          <label htmlFor={`${ids}-ticket`} className="inline">
            Quanto você cobra por cliente?
          </label>{" "}
          <span className="inline-flex items-center gap-1 align-middle">
            <span aria-hidden="true">R$</span>
            <input
              id={`${ids}-ticket`}
              inputMode="numeric"
              placeholder="700"
              value={ticket ?? ""}
              onChange={(e) => {
                const n = Number(e.target.value.replace(/\D/g, "").slice(0, 7));
                setTicket(n || null);
              }}
              className="h-9 w-24 rounded-lg border border-line-strong bg-paper px-2.5 text-[15px] font-semibold text-ink tabular-nums outline-none focus-visible:border-blue-bright focus-visible:shadow-[0_0_0_3px_rgba(111,151,255,0.35)]"
            />
          </span>
          <p className="mt-2" aria-live="polite">
            {ticket ? (
              <>
                São <span className="font-semibold text-ink tabular-nums">{formatPrice(last.withoutSite * ticket * 100)}</span> em jogo nesta busca.
                {monthsOfPro >= 1 && (
                  <>
                    {" "}
                    Fechar só 1 cliente paga{" "}
                    <span className="font-semibold text-ink">
                      {monthsOfPro === 1 ? "1 mês" : `${monthsOfPro} meses`} do {pro.name}
                    </span>
                    .
                  </>
                )}
              </>
            ) : (
              "Digite o valor para ver quanto está em jogo nesta busca."
            )}
          </p>
        </div>
      ) : (
        <p className="mt-4 max-w-[60ch] text-[15.5px] leading-relaxed text-ink-soft">
          Faça uma busca no{" "}
          <Link href="/radar" className="font-medium text-blue-ink underline underline-offset-2">
            Radar
          </Link>{" "}
          e volte aqui para ver a oportunidade na sua cidade. Escolha o plano e chame o primeiro com a mensagem pronta.
        </p>
      )}

      <ul className="mt-7 max-w-3xl divide-y divide-line overflow-hidden rounded-2xl border border-line">
        {paid.map((plan) => {
          const current = plan.id === currentPlanId;
          const body = (
            <>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[16.5px] font-semibold text-ink">
                  {plan.name}
                  {current && <span className="rounded-full bg-blue px-2 py-0.5 text-[11.5px] font-semibold text-white">Seu plano</span>}
                </span>
                <span className="mt-0.5 block text-[13.5px] text-muted">
                  {plan.searchesPerMonth} buscas por mês · {plan.aiPerMonth} mensagens com IA
                </span>
              </span>
              <span className="text-right">
                <span className="block text-[18px] font-semibold tracking-[-0.02em] text-ink tabular-nums">{formatPrice(plan.priceMonthCents)}</span>
                <span className="block text-[12.5px] text-muted">por mês</span>
              </span>
              {!current && (
                <svg viewBox="0 0 20 20" className="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m8 5 5 5-5 5" />
                </svg>
              )}
            </>
          );
          return (
            <li key={plan.id}>
              {current ? (
                <div className="flex items-center gap-4 px-5 py-4">{body}</div>
              ) : (
                <Link
                  href={`/assinar?plano=${plan.id}&ciclo=mensal`}
                  aria-label={`Assinar o ${plan.name} por ${formatPrice(plan.priceMonthCents)} por mês`}
                  className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-paper focus-visible:bg-paper"
                >
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={`${ids}-detalhe`}
        className="mt-5 inline-flex items-center gap-1.5 rounded text-[14px] font-medium text-blue-ink hover:underline hover:underline-offset-2"
      >
        Comparar os planos em detalhe
        <IconChevronDown size={16} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      <div id={`${ids}-detalhe`} hidden={!open} className="mt-6">
        {details}
      </div>
    </section>
  );
}
