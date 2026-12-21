"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useUser } from "@/components/auth/use-user";
import { useSavedLeads } from "@/components/radar/leads-store";
import { refreshUsage, useUsage } from "@/components/radar/usage-store";
import { callChange } from "@/components/checkout/shared";
import { aiAllowance, planInfo, shownEnd, type BillingCycle, type PlanId, type Usage } from "@/lib/plans";
import { SALES_WHATSAPP } from "@/lib/checkout";
import { PlanCards, type CardSwitch } from "./plan-cards";
import { KeepSubscription, OverdueNotice } from "./card-actions";
import { PlansHero } from "./plans-hero";

const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric" });

function Stat({ label, used, limit, note }: { label: string; used: number; limit: number | null; note?: string }) {
  const share = limit ? Math.min(1, used / limit) : 0;
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-ink tabular-nums">
        {used}
        <span className="text-[14px] font-normal text-muted"> {limit === null ? "sem limite" : `de ${limit}`}</span>
      </p>
      {limit !== null && (
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-paper" aria-hidden="true">
          <div className="meter-fill h-full rounded-full bg-blue-bright" style={{ transform: `scaleX(${share})` }} />
        </div>
      )}
      {note && <p className="mt-2 text-[12px] text-muted">{note}</p>}
    </div>
  );
}

/** Página /planos dentro do app: uso do mês, plano atual e os mesmos cartões da página inicial. */
export function PlansView() {
  const usage = useUsage();
  const user = useUser();
  const leads = useSavedLeads();
  const u = usage.status === "ready" ? usage.usage : null;
  const ai = u ? aiAllowance(u) : null;
  const router = useRouter();
  const [method, setMethod] = useState<string | null>(null);
  const [overdue, setOverdue] = useState(false);
  // Cancelou o cartão e ainda está no período pago: pode voltar atrás, não precisa comprar de novo.
  const canceledCard = Boolean(u && u.planId !== "gratis" && u.status === "cancelada" && method === "cartao");
  const paidActive = Boolean(u && u.planId !== "gratis" && (u.status !== "cancelada" || canceledCard));
  const courtesy = paidActive && method === "manual";
  const pix = method === "pix";
  const [daysLeft, setDaysLeft] = useState<number | null>(null);
  const byCard = paidActive && method === "cartao";
  const byPix = paidActive && pix;
  const [change, setChange] = useState<ChangeState | null>(null);

  // Como o plano atual foi pago (cartão renova sozinho; Pix não).
  const periodEnd = u?.periodEnd ?? null;
  const end = u ? shownEnd(u) : null;
  const planKey = u ? `${u.planId}-${u.status}-${periodEnd}` : "";
  useEffect(() => {
    if (!planKey) return;
    let alive = true;
    fetch("/api/assinatura")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { metodo?: string | null; pendente?: boolean } | null) => {
        if (!alive) return;
        setOverdue(Boolean(d?.pendente));
        setMethod(d?.metodo ?? null);
        // Dias até o fim do plano (calculado aqui, no navegador, e não durante a renderização).
        setDaysLeft(periodEnd ? Math.ceil((new Date(periodEnd).getTime() - Date.now()) / 86_400_000) : null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [planKey, periodEnd]);

  // Quem paga no cartão: mudança de plano agendada e cupom já usado.
  useEffect(() => {
    if (!byCard && !byPix) return;
    let alive = true;
    callChange<ChangeState>({ acao: "situacao" })
      .then((d) => alive && setChange(d))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [byCard, byPix, planKey]);

  // Ao voltar da página de pagamento, atualiza o plano (o webhook pode ter liberado).
  useEffect(() => {
    const onFocus = () => refreshUsage();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  const cards = (
    <>
      {!SALES_WHATSAPP && process.env.NODE_ENV !== "production" && (
        <p className="mb-3 text-[12.5px] text-warn">Desenvolvimento: defina NEXT_PUBLIC_WHATSAPP_VENDAS no .env.local.</p>
      )}
      <PlanCards
        context="app"
        currentPlanId={u?.planId}
        email={user?.email}
        switchOnly={paidActive && !courtesy}
        courtesy={courtesy}
        cardSwitch={byCard || byPix ? { cycle: u?.billingCycle ?? "mensal", coupon: change?.cupom ?? null } : null}
        onSubscribe={(plan, cycle) => router.push(`/assinar?plano=${plan.id}&ciclo=${cycle}`)}
      />
    </>
  );

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <header className="flex h-16 items-center border-b border-line bg-surface px-4 sm:px-6">
        <h1 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Planos</h1>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {!paidActive && usage.status !== "off" && (
          <div className="mb-12">
            <PlansHero
              currentPlanId={u?.planId}
              details={
                <>
                  <p className="mb-5 max-w-[60ch] text-[14px] leading-relaxed text-ink-soft">
                    Pague no cartão (renova sozinho, cancele quando quiser) ou no Pix (30 dias ou 1 ano por vez). O plano é liberado na hora.
                  </p>
                  {cards}
                </>
              }
            />
          </div>
        )}
        <section aria-labelledby="uso-titulo">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="uso-titulo" className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
              {u ? `Seu plano: ${u.planName}` : "Seu uso"}
            </h2>
            {u && end && (
              <p className="text-[13.5px] text-muted">
                {u.status === "cancelada" || pix || courtesy ? "Acesso até " : u.status === "atrasada" ? "Pagamento pendente desde " : "Renova em "}
                {dateFormat.format(new Date(end))}
              </p>
            )}
          </div>

          {usage.status === "off" ? (
            <p className="mt-4 text-[14px] text-muted">Modo de desenvolvimento (sem Supabase): não há plano nem limites.</p>
          ) : usage.status === "error" ? (
            <p role="alert" className="mt-4 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-[14px] text-danger">
              Não foi possível carregar seu uso agora. Recarregue a página em instantes.
            </p>
          ) : u && ai ? (
            <>
            {(u.status === "atrasada" || overdue) && <OverdueNotice />}
            {canceledCard && <KeepSubscription key={planKey} usage={u} />}
            {byCard && change?.agendada && (
              <ScheduledNote change={change.agendada} onUndone={() => setChange({ ...change, agendada: null })} />
            )}
            {pix && u.planId !== "gratis" && daysLeft !== null && daysLeft >= 0 && (
              <div className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[14px] leading-relaxed ${daysLeft <= 5 ? "border-warn/40 bg-warn/10 text-warn" : "border-line bg-surface text-ink-soft"}`}>
                <p>
                  {daysLeft <= 5
                    ? `Seu plano termina em ${daysLeft === 0 ? "menos de 1 dia" : daysLeft === 1 ? "1 dia" : `${daysLeft} dias`}. Renove para não voltar ao grátis.`
                    : "Você pagou por Pix: o plano não renova sozinho. Renove quando quiser; os dias se somam."}
                </p>
                <Link
                  href={`/assinar?plano=${u.planId}&ciclo=${u.billingCycle ?? "mensal"}&metodo=pix`}
                  className="inline-flex h-9 items-center rounded-lg bg-blue px-3.5 text-[13.5px] font-semibold text-white hover:bg-blue-strong"
                >
                  Renovar pelo Pix
                </Link>
              </div>
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <Stat label="Buscas neste mês" used={u.searchesUsed} limit={u.searchesPerMonth} note="Volta a zero no dia 1º." />
              <Stat
                label={ai.period === "total" ? "Mensagens com IA (teste)" : "Mensagens com IA neste mês"}
                used={ai.used}
                limit={ai.limit}
                note={ai.period === "total" ? "As mensagens prontas não têm limite." : "Volta a zero no dia 1º."}
              />
              <Stat label="Leads salvos" used={leads.length} limit={u.maxLeads} />
            </div>
            {u.planId !== "gratis" && u.status && u.status !== "cancelada" && method === "cartao" && <CancelSubscription usage={u} />}
            </>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-3" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-[104px] animate-pulse rounded-2xl bg-surface" />
              ))}
            </div>
          )}
        </section>

        {paidActive ? (
          <section aria-labelledby="planos-titulo" className="mt-12">
            <h2 id="planos-titulo" className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
              Planos
            </h2>
            <p className="mt-1.5 max-w-[60ch] text-[14px] leading-relaxed text-ink-soft">
              {canceledCard
                ? "Para trocar de plano, toque antes em Manter minha assinatura."
                : courtesy
                ? "Seu plano foi liberado pelo atendimento. Se você assinar, a assinatura começa hoje e substitui essa liberação."
                : byCard
                ? "Troque quando quiser. Antes de confirmar, você vê quanto paga e quando a mudança vale."
                : byPix
                ? "Troque quando quiser. Num plano maior, o que sobrou do atual vira desconto no Pix. Num menor, a troca fica para quando o período pago terminar."
                : "Troque quando quiser. Antes de confirmar, você vê quanto paga e quando a mudança vale."}
            </p>
            <div className="mt-6">{cards}</div>
          </section>
        ) : null}
      </div>
    </div>
  );
}

type ChangeState = { agendada: { plano: PlanId; ciclo: BillingCycle; em: string } | null; cupom: CardSwitch["coupon"] };

/** Mudança de plano marcada para o fim do período, com a opção de desfazer. */
function ScheduledNote({ change, onUndone }: { change: NonNullable<ChangeState["agendada"]>; onUndone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function undo() {
    setBusy(true);
    setFailed(false);
    try {
      await callChange({ acao: "desfazer" });
      onUndone();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-[14px] leading-relaxed text-ink-soft">
      <p role="status">
        Seu plano muda para {planInfo(change.plano).name} {change.ciclo} em {dateFormat.format(new Date(change.em))}.
      </p>
      <button
        type="button"
        onClick={undo}
        disabled={busy}
        className="inline-flex h-9 items-center rounded-lg border border-line-strong px-3.5 text-[13.5px] font-semibold text-ink hover:bg-paper disabled:opacity-60"
      >
        {busy ? "Desfazendo…" : "Desfazer mudança"}
      </button>
      {failed && (
        <p role="alert" className="w-full text-danger">
          Não foi possível desfazer agora. Tente de novo.
        </p>
      )}
    </div>
  );
}

/** Cancelar a assinatura em duas etapas (sem janela do navegador). O acesso segue até o fim do período pago. */
export function CancelSubscription({ usage }: { usage: Usage }) {
  const [step, setStep] = useState<"idle" | "confirm" | "busy">("idle");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const end = shownEnd(usage);
  const until = end ? dateFormat.format(new Date(end)) : null;

  async function cancel() {
    setStep("busy");
    setMessage(null);
    try {
      const res = await fetch("/api/assinatura/cancelar", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { erro?: string };
      if (!res.ok) throw new Error(data.erro ?? "Não foi possível cancelar agora. Tente de novo.");
      setMessage({ ok: true, text: until ? `Assinatura cancelada. Você continua com o ${usage.planName} até ${until}.` : "Assinatura cancelada." });
      refreshUsage();
      setStep("idle");
    } catch (err) {
      setMessage({ ok: false, text: err instanceof Error ? err.message : "Não foi possível cancelar agora." });
      setStep("confirm");
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13.5px]">
      {step === "idle" ? (
        <button type="button" onClick={() => setStep("confirm")} className="rounded font-medium text-muted underline-offset-2 hover:text-ink hover:underline">
          Cancelar assinatura
        </button>
      ) : (
        <>
          <span className="text-ink-soft">
            Cancelar mesmo? Você não paga mais nada{until ? ` e mantém o acesso até ${until}` : ""}.
          </span>
          <button
            type="button"
            onClick={cancel}
            disabled={step === "busy"}
            className="inline-flex h-9 items-center rounded-lg border border-danger/50 px-3 font-semibold text-danger transition-colors hover:bg-danger/10 disabled:opacity-60"
          >
            {step === "busy" ? "Cancelando…" : "Confirmar cancelamento"}
          </button>
          <button type="button" onClick={() => setStep("idle")} disabled={step === "busy"} className="rounded font-medium text-ink-soft hover:text-ink">
            Manter assinatura
          </button>
        </>
      )}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`w-full ${message.ok ? "text-ink-soft" : "text-danger"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
