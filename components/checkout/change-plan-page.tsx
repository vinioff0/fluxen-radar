"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useUser } from "@/components/auth/use-user";
import { IconArrowLeft, IconCheck } from "@/components/radar/icons";
import { checkoutTarget } from "@/lib/checkout";
import { formatPrice, planFeatures, planInfo, type BillingCycle, type PlanId } from "@/lib/plans";
import { PixForm } from "./pix-form";
import { callChange, pollPaid, type ChangeFailure, type Paid } from "./shared";
import { stripePromise } from "./stripe-client";

/** Página /trocar: mostra quanto custa e quando vale, e só então confirma a troca (no cartão ou no Pix). */

type Preview = {
  agendada: boolean;
  hoje: number;
  atual: { plano: PlanId; ciclo: BillingCycle; valor: number };
  recorrente: number;
  cupom: string | null;
  proxima: string;
  cartao: string | null;
  momento: number;
};
/** Quem paga no Pix (lib/pix-change.ts). */
type PixPreview = {
  metodo: "pix";
  situacao: "agora" | "fim" | "atendimento";
  atual: { plano: PlanId; ciclo: BillingCycle; valor: number };
  novo: number;
  cupom: string | null;
  dias: number;
  credito: number;
  hoje: number;
  ate: string;
  momento: number;
};
type Confirmed = { situacao: "feita" | "agendada" | "confirmar"; id: string; clientSecret?: string };
type Done = { kind: "agendada"; from: string } | { kind: "feita"; confirmed: boolean; until?: string };

const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
const day = (iso: string) => dateFormat.format(new Date(iso));
const per = (c: BillingCycle) => (c === "anual" ? "por ano" : "por mês");

const asFailure = (err: unknown): ChangeFailure =>
  err && typeof err === "object" && "code" in err ? (err as ChangeFailure) : { message: "Não foi possível concluir agora.", code: "incerta" };

const primaryClass =
  "inline-flex h-12 w-full items-center justify-center rounded-xl bg-blue px-5 text-[15.5px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_24px_-12px_rgba(31,91,255,0.9)] transition-[background-color,transform] hover:bg-blue-strong active:scale-[0.99] disabled:opacity-60";

export function ChangePlanPage() {
  const params = useSearchParams();
  const plan = planInfo(params.get("plano") === "essencial" ? "essencial" : "pro");
  const cycle: BillingCycle = params.get("ciclo") === "anual" ? "anual" : "mensal";
  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <header className="flex h-16 items-center gap-3 border-b border-line bg-surface px-4 sm:px-6">
        <Link
          href="/planos"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-paper hover:text-ink"
          aria-label="Voltar aos planos"
        >
          <IconArrowLeft />
        </Link>
        <h1 className="truncate text-[17px] font-semibold tracking-[-0.02em] text-ink">
          Mudar para o {plan.name} {cycle}
        </h1>
      </header>
      <div className="mx-auto max-w-xl px-4 py-8 sm:px-6 sm:py-10">
        <Change key={`${plan.id}-${cycle}`} planId={plan.id} cycle={cycle} />
      </div>
    </div>
  );
}

function Change({ planId, cycle }: { planId: PlanId; cycle: BillingCycle }) {
  const plan = planInfo(planId);
  const [preview, setPreview] = useState<Preview | PixPreview | null>(null);
  /** a prévia foi recusada (mesmo plano, atrasada, já agendada...) */
  const [blocked, setBlocked] = useState<ChangeFailure | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ChangeFailure | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  useEffect(() => {
    let alive = true;
    callChange<Preview | PixPreview>({ acao: "previa", plano: planId, ciclo: cycle })
      .then((p) => alive && setPreview(p))
      .catch((err: unknown) => alive && setBlocked(asFailure(err)));
    return () => {
      alive = false;
    };
  }, [planId, cycle, attempt]);

  /** O valor proporcional muda com o tempo: cada nova tentativa parte de um cálculo novo. */
  function recalculate() {
    setPreview(null);
    setBlocked(null);
    setAttempt((n) => n + 1);
  }

  /** Pix da troca: o servidor confere o valor que a tela mostrou antes de criar o código. */
  async function startPix(p: PixPreview) {
    try {
      return await callChange<{ id: string; clientSecret: string }>({ acao: "confirmar", plano: planId, ciclo: cycle, momento: p.momento, hoje: p.hoje });
    } catch (err) {
      const failure = asFailure(err);
      setError(failure);
      if (failure.code !== "incerta") recalculate();
      throw failure;
    }
  }

  const until = preview && "metodo" in preview ? preview.ate : undefined;
  const pixPaid = useCallback(
    async (paid: Paid) => setDone({ kind: "feita", confirmed: await pollPaid(paid), until }),
    [until],
  );

  async function confirm(p: Preview) {
    setBusy(true);
    setError(null);
    try {
      const { momento, hoje, recorrente, agendada } = p;
      const r = await callChange<Confirmed>({ acao: "confirmar", plano: planId, ciclo: cycle, momento, hoje, recorrente, agendada });
      if (r.situacao === "agendada") {
        setDone({ kind: "agendada", from: p.proxima });
        return;
      }
      if (r.situacao === "confirmar") {
        const stripe = await stripePromise;
        const result = stripe ? await stripe.handleNextAction({ clientSecret: r.clientSecret! }) : { error: true };
        if (result.error) {
          // Anula a fatura para ela não ser cobrada depois. Se nem isso responder, o resultado é incerto.
          await callChange({ acao: "anular" });
          throw {
            message: "O banco não confirmou a compra. Nada foi cobrado e seu plano continua o mesmo.",
            code: "banco",
          } satisfies ChangeFailure;
        }
      }
      setDone({ kind: "feita", confirmed: await pollPaid({ tipo: "cartao", id: r.id }) });
    } catch (err) {
      const failure = asFailure(err);
      setError(failure);
      if (failure.code !== "incerta") recalculate();
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Panel>
        <div role="status">
          <span className="grid size-12 place-items-center rounded-full bg-blue text-white">
            <IconCheck size={24} strokeWidth={2.2} />
          </span>
          <h2 className="mt-5 text-[22px] font-semibold tracking-[-0.03em] text-ink">
            {done.kind === "agendada" ? "Mudança agendada" : done.confirmed ? `Pronto! Você está no ${plan.name} ${cycle}.` : "Pagamento em confirmação"}
          </h2>
          <p className="mt-2 text-[14.5px] leading-relaxed text-ink-soft">
            {done.kind === "agendada"
              ? `Seu plano atual continua até ${day(done.from)}. Depois, muda sozinho para o ${plan.name} ${cycle}. Até lá, você pode desfazer na página Planos.`
              : done.confirmed
                ? done.until
                  ? `Os limites novos já valem. O plano vai até ${day(done.until)}; depois, renove pelo Pix.`
                  : "Os limites novos já valem."
                : "Está demorando um pouco mais que o normal. O plano novo aparece na página Planos assim que o pagamento for confirmado."}
          </p>
        </div>
        <Link href="/planos" className={`${primaryClass} mt-6`}>
          Ver meu plano
        </Link>
      </Panel>
    );
  }

  if (error?.code === "incerta") {
    return (
      <Panel>
        <p role="alert" className="text-[15px] leading-relaxed text-ink">
          Não conseguimos confirmar o resultado. Confira seu plano antes de tentar de novo.
        </p>
        <Link href="/planos" className={`${primaryClass} mt-6`}>
          Conferir meu plano
        </Link>
      </Panel>
    );
  }

  if (blocked) {
    const retry = blocked.code === "indisponivel" || blocked.code === "incerta";
    return (
      <Panel>
        <p role="alert" className="text-[15px] leading-relaxed text-ink">
          {blocked.message}
        </p>
        {retry ? (
          <button type="button" onClick={recalculate} className={`${primaryClass} mt-6`}>
            Tentar de novo
          </button>
        ) : (
          <Link href="/planos" className={`${primaryClass} mt-6`}>
            {blocked.code === "troca_agendada" ? "Ver e desfazer a mudança" : "Ver meu plano"}
          </Link>
        )}
      </Panel>
    );
  }

  return (
    <>
      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-[14px] leading-relaxed text-danger">
          {error.message}
        </p>
      )}
      {preview && "metodo" in preview ? (
        <PixOffer preview={preview} planId={planId} cycle={cycle} start={() => startPix(preview)} onPaid={pixPaid} />
      ) : preview ? (
        <Offer preview={preview} planId={planId} cycle={cycle} busy={busy} onConfirm={() => confirm(preview)} />
      ) : (
        <div aria-busy="true">
          <span className="sr-only" role="status">
            Calculando o valor
          </span>
          <span className="block h-[460px] animate-pulse rounded-3xl bg-surface motion-reduce:animate-none" />
        </div>
      )}
    </>
  );
}

function Offer({
  preview: p,
  planId,
  cycle,
  busy,
  onConfirm,
}: {
  preview: Preview;
  planId: PlanId;
  cycle: BillingCycle;
  busy: boolean;
  onConfirm: () => void;
}) {
  const plan = planInfo(planId);
  const label = p.agendada ? "Agendar mudança" : p.hoje > 0 ? `Pagar ${formatPrice(p.hoje)} e mudar` : "Mudar de plano";
  return (
    <Panel>
      <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-ink">Plano {plan.name}</h2>
      <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-soft">
        {p.agendada
          ? `Nada é cobrado hoje. Você continua no plano atual até ${day(p.proxima)}, porque esse período já está pago.`
          : "O plano novo vale na hora. Hoje você paga só a diferença, já descontado o que sobrou do plano atual."}
      </p>
      <ul className="mt-5 space-y-2 text-[14.5px] text-ink">
        {planFeatures(plan).map((f) => (
          <li key={f} className="flex gap-2.5">
            <IconCheck size={18} className="mt-0.5 shrink-0 text-blue-ink" />
            {f}
          </li>
        ))}
      </ul>
      <dl className="mt-6 divide-y divide-line border-y border-line text-[14.5px]">
        <Line label="Valor atual" note={`${planInfo(p.atual.plano).name} ${p.atual.ciclo}`}>
          {formatPrice(p.atual.valor)} {per(p.atual.ciclo)}
        </Line>
        <Line label={`A partir de ${day(p.proxima)}`} note={`${plan.name} ${cycle}${p.cupom ? `, com o cupom ${p.cupom}` : ""}`}>
          {formatPrice(p.recorrente)} {per(cycle)}
        </Line>
        <Line label="Cartão">{p.cartao ? `Final ${p.cartao}` : "O da sua assinatura"}</Line>
        <div className="flex items-baseline justify-between gap-4 py-4">
          <dt className="font-medium text-ink">Você paga hoje</dt>
          <dd className="text-[24px] font-semibold tracking-[-0.03em] text-ink tabular-nums">{formatPrice(p.hoje)}</dd>
        </div>
      </dl>
      <button type="button" onClick={onConfirm} disabled={busy} className={`${primaryClass} mt-6`}>
        {busy ? "Confirmando…" : label}
      </button>
      <p className="mt-3 text-center text-[12.5px] leading-relaxed text-muted">
        Ao confirmar, você autoriza a cobrança de {formatPrice(p.recorrente)} {per(cycle)} neste cartão a partir de {day(p.proxima)}, até
        cancelar.
      </p>
    </Panel>
  );
}

function PixOffer({
  preview: p,
  planId,
  cycle,
  start,
  onPaid,
}: {
  preview: PixPreview;
  planId: PlanId;
  cycle: BillingCycle;
  start: () => Promise<{ id: string; clientSecret: string }>;
  onPaid: (paid: Paid) => void;
}) {
  const plan = planInfo(planId);
  const user = useUser();
  const current = `${planInfo(p.atual.plano).name} ${p.atual.ciclo}`;
  const next = `${plan.name} ${cycle}${p.cupom ? `, com o cupom ${p.cupom}` : ""}`;

  if (p.situacao === "fim") {
    return (
      <Panel>
        <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-ink">Plano {plan.name}</h2>
        <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-soft">
          Nada muda agora. Você continua no {current} até {day(p.ate)}, porque esse período já está pago.
        </p>
        <dl className="mt-6 divide-y divide-line border-y border-line text-[14.5px]">
          <Line label="Até" note={current}>
            {day(p.ate)}
          </Line>
          <Line label="Depois" note={next}>
            {formatPrice(p.novo)} {per(cycle)}
          </Line>
        </dl>
        <p className="mt-5 text-[14px] leading-relaxed text-ink-soft">
          O Pix não renova sozinho. Quando o plano atual terminar, assine o {plan.name} {cycle} pelo Pix na página Planos.
        </p>
        <Link href="/planos" className={`${primaryClass} mt-6`}>
          Ver meu plano
        </Link>
      </Panel>
    );
  }

  if (p.situacao === "atendimento") {
    return (
      <Panel>
        <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-ink">Plano {plan.name}</h2>
        <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-soft">
          {p.credito >= p.novo
            ? `O que sobrou do seu plano atual (${formatPrice(p.credito)}) já cobre o ${plan.name} ${cycle}.`
            : `Depois do desconto do que sobrou do plano atual, faltariam menos de R$ 0,50, abaixo do mínimo do Pix.`}{" "}
          Fale com a gente pelo WhatsApp para trocar sem pagar nada a mais.
        </p>
        <a
          href={checkoutTarget(plan, cycle, user?.email, "trocar").href}
          target="_blank"
          rel="noopener noreferrer"
          className={`${primaryClass} mt-6`}
        >
          Falar no WhatsApp
        </a>
      </Panel>
    );
  }

  return (
    <Panel>
      <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-ink">Plano {plan.name}</h2>
      <p className="mt-1.5 text-[14.5px] leading-relaxed text-ink-soft">
        O plano novo vale assim que o Pix for pago. O que sobrou do plano atual vira desconto.
      </p>
      <ul className="mt-5 space-y-2 text-[14.5px] text-ink">
        {planFeatures(plan).map((f) => (
          <li key={f} className="flex gap-2.5">
            <IconCheck size={18} className="mt-0.5 shrink-0 text-blue-ink" />
            {f}
          </li>
        ))}
      </ul>
      <dl className="mt-6 divide-y divide-line border-y border-line text-[14.5px]">
        <Line label={`Plano ${plan.name}`} note={next}>
          {formatPrice(p.novo)}
        </Line>
        <Line label="Desconto do plano atual" note={`${p.dias === 1 ? "1 dia" : `${p.dias} dias`} que sobraram do ${current}`}>
          − {formatPrice(p.credito)}
        </Line>
        <Line label="Novo período" note="Começa hoje">
          Até {day(p.ate)}
        </Line>
        <div className="flex items-baseline justify-between gap-4 py-4">
          <dt className="font-medium text-ink">Você paga hoje</dt>
          <dd className="text-[24px] font-semibold tracking-[-0.03em] text-ink tabular-nums">{formatPrice(p.hoje)}</dd>
        </div>
      </dl>
      <p className="mt-4 text-[13px] leading-relaxed text-muted">
        O desconto vale pelos dias inteiros que faltam, no valor que você pagou. O Pix não renova sozinho: depois de {day(p.ate)}, renove quando
        quiser.
      </p>
      <div className="mt-6">
        <PixForm plan={plan} cycle={cycle} cents={p.hoje} email={user?.email} start={start} onPaid={onPaid} />
      </div>
    </Panel>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return <section className="rounded-3xl border border-line bg-surface p-5 sm:p-7">{children}</section>;
}

function Line({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3.5">
      <dt className="text-ink-soft">
        {label}
        {note && <span className="block text-[13px] text-muted">{note}</span>}
      </dt>
      <dd className="shrink-0 text-right font-medium text-ink tabular-nums">{children}</dd>
    </div>
  );
}
