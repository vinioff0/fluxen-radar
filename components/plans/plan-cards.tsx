"use client";

import Link from "next/link";
import { useState } from "react";
import { checkoutTarget } from "@/lib/checkout";
import { CouponField, couponPrice, useCoupon, type CouponPrices, type CouponState } from "./coupon";
import { formatPrice, PLANS, planFeatures, RESULTS_PER_SEARCH, type BillingCycle, type PlanId, type PlanInfo } from "@/lib/plans";

/** Assinatura atual no cartão: ciclo e cupom que a conta já usou (cupom novo não vale na troca). */
export type CardSwitch = { cycle: BillingCycle; coupon: { code: string; prices: CouponPrices } | null };

/**
 * Cartões de planos: os mesmos na página de apresentação (claro) e em /planos (tema escuro do app,
 * pelos tokens redefinidos em .cabine). O Pro ganha destaque visual, sem selo de “mais escolhido”.
 *
 * context="site": visitante sem conta → “Começar grátis” e “Assinar” levam a criar a conta.
 * context="app": pessoa logada → “Assinar” chama onSubscribe (página de pagamento /assinar, Stripe).
 *   Quem já paga no cartão ou no Pix (cardSwitch) troca em /trocar; plano liberado à mão (switchOnly), pelo WhatsApp.
 */
export function PlanCards({
  context,
  currentPlanId,
  email,
  signupHref = "/entrar?modo=criar",
  onSubscribe,
  switchOnly = false,
  cardSwitch = null,
  courtesy = false,
}: {
  context: "site" | "app";
  currentPlanId?: PlanId;
  email?: string | null;
  signupHref?: string;
  onSubscribe?: (plan: PlanInfo, cycle: BillingCycle) => void;
  switchOnly?: boolean;
  cardSwitch?: CardSwitch | null;
  /** plano liberado pelo atendimento: pode assinar qualquer um, inclusive o atual */
  courtesy?: boolean;
}) {
  const [cycle, setCycle] = useState<BillingCycle>("mensal");
  const typedCoupon = useCoupon();
  const ownCoupon: CouponState = cardSwitch?.coupon ? { status: "valid", ...cardSwitch.coupon, remaining: 0, total: 0 } : { status: "idle" };
  const coupon = cardSwitch ? ownCoupon : typedCoupon;

  return (
    <div>
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
        <div role="radiogroup" aria-label="Forma de pagamento" className="relative grid grid-cols-2 rounded-xl border border-line bg-paper p-1">
          <span
            aria-hidden="true"
            className={`absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-lg bg-surface shadow-[0_1px_3px_rgba(10,16,34,0.18)] transition-transform duration-300 ease-[var(--ease-out-expo)] motion-reduce:transition-none ${
              cycle === "anual" ? "translate-x-full" : ""
            }`}
          />
          {(["mensal", "anual"] as const).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={cycle === c}
              onClick={() => setCycle(c)}
              className={`relative h-9 min-w-[104px] rounded-lg px-4 text-[14px] font-medium transition-colors ${
                cycle === c ? "text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {c === "mensal" ? "Mensal" : "Anual"}
            </button>
          ))}
        </div>
        <p className="text-center text-[14px] text-ink-soft sm:text-right">
          Anual: <span className="font-semibold text-ink">pague 10 meses e leve 12</span>.
        </p>
      </div>

      {!cardSwitch && <CouponField className="mt-5" />}

      <ul className="mt-6 grid gap-4 lg:grid-cols-3 lg:items-stretch">
        {PLANS.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            cycle={cycle}
            current={currentPlanId === plan.id}
            coupon={coupon}
            context={context}
            email={email}
            signupHref={signupHref}
            onSubscribe={onSubscribe}
            switchOnly={switchOnly}
            cardSwitch={cardSwitch}
            courtesy={courtesy}
          />
        ))}
      </ul>

      <p className="mt-5 text-center text-[13.5px] text-muted">Cada busca traz até {RESULTS_PER_SEARCH} empresas.</p>
    </div>
  );
}

function PlanCard({
  plan,
  cycle,
  current,
  coupon,
  context,
  email,
  signupHref,
  onSubscribe,
  switchOnly,
  cardSwitch,
  courtesy,
}: {
  plan: PlanInfo;
  cycle: BillingCycle;
  current: boolean;
  coupon: CouponState;
  context: "site" | "app";
  email?: string | null;
  signupHref: string;
  onSubscribe?: (plan: PlanInfo, cycle: BillingCycle) => void;
  switchOnly: boolean;
  cardSwitch: CardSwitch | null;
  courtesy: boolean;
}) {
  const featured = plan.id === "pro";
  const free = plan.priceMonthCents === 0;
  const yearly = cycle === "anual" && plan.priceYearCents !== null;
  const fullPrice = free ? 0 : yearly ? plan.priceYearCents! : plan.priceMonthCents;
  const discounted = free ? null : couponPrice(coupon, plan.id, yearly ? "anual" : "mensal", fullPrice);
  const price = discounted ?? fullPrice;
  const perMonthOnYear = yearly ? Math.round(price / 12) : null;
  const couponQuery = discounted !== null && coupon.status === "valid" ? `&cupom=${coupon.code}` : "";
  const titleId = `plano-${plan.id}`;

  let action: { label: string; href: string; external: boolean } | { label: string; onClick: () => void } | null;
  if (free) {
    action = context === "site" ? { label: "Começar grátis", href: signupHref, external: false } : null;
  } else if (context === "site") {
    action = { label: `Assinar o ${plan.name}`, href: `${signupHref}&depois=${encodeURIComponent(`/assinar?plano=${plan.id}&ciclo=${cycle}${couponQuery}`)}`, external: false };
  } else if (cardSwitch) {
    action = {
      label: `Mudar para o ${current ? cycle : plan.name}`,
      href: `/trocar?plano=${plan.id}&ciclo=${cycle}`,
      external: false,
    };
  } else if (switchOnly || !onSubscribe) {
    action = {
      label: switchOnly ? `Trocar para o ${plan.name}` : `Assinar o ${plan.name}`,
      href: checkoutTarget(plan, cycle, email, switchOnly ? "trocar" : "assinar").href,
      external: true,
    };
  } else {
    action = { label: `Assinar o ${plan.name}`, onClick: () => onSubscribe(plan, cycle) };
  }

  return (
    <li
      aria-labelledby={titleId}
      className={`relative flex flex-col rounded-3xl border p-6 sm:p-7 ${
        featured
          ? "border-blue bg-surface shadow-[0_0_0_1px_var(--color-blue),0_30px_60px_-30px_rgba(31,91,255,0.55)]"
          : "border-line bg-surface"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 id={titleId} className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
          {plan.name}
        </h3>
        {current && (
          <span className="shrink-0 whitespace-nowrap rounded-full bg-blue px-2.5 py-1 text-[12px] font-semibold text-white">Seu plano</span>
        )}
      </div>
      <p className="mt-1.5 text-[14px] leading-relaxed text-ink-soft">{plan.pitch}</p>

      {discounted !== null && (
        <p className="mt-5 text-[13.5px] text-muted">
          De <s className="tabular-nums">{formatPrice(fullPrice)}</s> por
        </p>
      )}
      <p className={`${discounted !== null ? "mt-1" : "mt-6"} flex items-baseline gap-1.5`}>
        <span className="text-[40px] font-semibold leading-none tracking-[-0.04em] text-ink tabular-nums">{formatPrice(price)}</span>
        <span className="text-[14px] text-muted">{free ? "para sempre" : yearly ? "por ano" : "por mês"}</span>
      </p>
      <p className="mt-2 min-h-5 text-[13px] text-muted">
        {perMonthOnYear !== null
          ? `Equivale a ${formatPrice(perMonthOnYear)} por mês.`
          : !free && plan.priceYearCents !== null
            ? `Ou ${formatPrice(couponPrice(coupon, plan.id, "anual", plan.priceYearCents) ?? plan.priceYearCents)} no anual.`
            : "Sem cartão de crédito."}
      </p>

      <ul className="mt-6 space-y-2.5 border-t border-line pt-6 text-[14.5px] text-ink">
        {planFeatures(plan).map((f) => (
          <li key={f} className="flex gap-2.5">
            <svg viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0 text-blue-ink" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4.5 10.5 8 14l7.5-8" />
            </svg>
            {f}
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-7">
        {current && !courtesy && (!cardSwitch || cardSwitch.cycle === cycle) ? (
          <p className="flex h-11 items-center justify-center rounded-xl border border-line text-[14px] font-medium text-ink-soft">Plano atual</p>
        ) : action ? (
          "onClick" in action ? (
            <button type="button" onClick={action.onClick} className={buttonClass(featured)}>
              {action.label}
            </button>
          ) : action.external ? (
            <a
              href={action.href}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass(featured)}
            >
              {action.label}
            </a>
          ) : (
            <Link href={action.href} className={buttonClass(featured)}>
              {action.label}
            </Link>
          )
        ) : (
          <p className="flex h-11 items-center justify-center text-[13.5px] text-muted">Você volta para este plano se cancelar.</p>
        )}
      </div>
    </li>
  );
}

function buttonClass(featured: boolean) {
  return `inline-flex h-11 w-full items-center justify-center rounded-xl text-[15px] font-semibold transition-[background-color,border-color,transform] active:scale-[0.99] ${
    featured
      ? "bg-blue text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_24px_-12px_rgba(31,91,255,0.9)] hover:bg-blue-strong"
      : "border border-line-strong bg-surface text-ink hover:border-ink/30 hover:bg-paper"
  }`;
}
