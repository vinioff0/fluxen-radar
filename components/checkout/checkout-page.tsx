"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Elements } from "@stripe/react-stripe-js";
import { useUser } from "@/components/auth/use-user";
import { refreshUsage } from "@/components/radar/usage-store";
import { IconArrowLeft, IconCheck } from "@/components/radar/icons";
import { applyCoupon, CouponField, couponPrice, useCoupon } from "@/components/plans/coupon";
import { checkoutTarget } from "@/lib/checkout";
import { formatPrice, planFeatures, planInfo, type BillingCycle, type PlanInfo } from "@/lib/plans";
import { CardForm } from "./card-form";
import { confirmPaid, type Method, type Paid } from "./shared";
import { PixForm } from "./pix-form";
import { appearance, stripeEnabled, stripePromise } from "./stripe-client";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Confere algumas vezes (o banco pode levar uns segundos) e atualiza o medidor de uso. */
async function pollPaid(paid: Paid) {
  let status: "pago" | "pendente" | "falhou" = "pendente";
  for (let i = 0; i < 6 && status === "pendente"; i++) {
    if (i > 0) await wait(2000);
    status = await confirmPaid(paid);
  }
  refreshUsage();
  return status === "pago";
}

export function CheckoutPage() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const user = useUser();
  const requested = planInfo(params.get("plano") ?? "pro");
  const plan = requested.priceMonthCents > 0 ? requested : planInfo("pro");
  const [cycle, setCycle] = useState<BillingCycle>(params.get("ciclo") === "anual" ? "anual" : "mensal");
  const [method, setMethod] = useState<Method>(params.get("metodo") === "pix" ? "pix" : "cartao");
  const [done, setDone] = useState<{ confirmed: boolean } | null>(null);
  const coupon = useCoupon();
  const urlCoupon = params.get("cupom");

  useEffect(() => {
    if (urlCoupon) void applyCoupon(urlCoupon);
  }, [urlCoupon]);

  // Volta de uma autenticação do banco (3D Secure com redirecionamento): ?tipo=cartao&id=sub_...
  const returnId = params.get("id");
  const returnTipo = params.get("tipo");

  const finish = useCallback((paid: Paid) => {
    void pollPaid(paid).then((confirmed) => setDone({ confirmed }));
  }, []);

  useEffect(() => {
    if (!returnId || (returnTipo !== "cartao" && returnTipo !== "pix")) return;
    let alive = true;
    void pollPaid({ tipo: returnTipo, id: returnId }).then((confirmed) => alive && setDone({ confirmed }));
    return () => {
      alive = false;
    };
  }, [returnId, returnTipo]);

  const fullCents = cycle === "anual" && plan.priceYearCents ? plan.priceYearCents : plan.priceMonthCents;
  const discounted = couponPrice(coupon, plan.id, cycle, fullCents);
  const cents = discounted ?? fullCents;
  const couponCode = discounted !== null && coupon.status === "valid" ? coupon.code : null;

  // Mantém a URL igual à escolha (recarregar a página não muda o pedido).
  useEffect(() => {
    if (returnId) return;
    const q = new URLSearchParams({ plano: plan.id, ciclo: cycle, metodo: method });
    if (couponCode) q.set("cupom", couponCode);
    router.replace(`${pathname}?${q}`, { scroll: false });
  }, [plan.id, cycle, method, couponCode, returnId, router, pathname]);
  const per = cycle === "anual" ? "por ano" : "por mês";

  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <header className="flex h-16 items-center gap-3 border-b border-line bg-surface px-4 sm:px-6">
        <Link
          href="/planos"
          className="inline-flex size-9 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-paper hover:text-ink"
          aria-label="Voltar aos planos"
        >
          <IconArrowLeft />
        </Link>
        <h1 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Assinar o {plan.name}</h1>
      </header>

      {done || returnId ? (
        <Success plan={plan} pending={!done} confirmed={done?.confirmed ?? false} />
      ) : (
        <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-10">
          <Summary plan={plan} cycle={cycle} onCycle={setCycle} method={method} cents={cents} fullCents={fullCents} per={per} />

          <section aria-labelledby="pagamento-titulo" className="rounded-3xl border border-line bg-surface p-5 sm:p-7">
            <h2 id="pagamento-titulo" className="text-[18px] font-semibold tracking-[-0.02em] text-ink">
              Pagamento
            </h2>

            {!stripeEnabled || !stripePromise ? (
              <Offline plan={plan} cycle={cycle} email={user?.email} />
            ) : (
              <>
                <div role="radiogroup" aria-label="Forma de pagamento" className="mt-4 grid grid-cols-2 gap-2">
                  <MethodOption active={method === "cartao"} onClick={() => setMethod("cartao")} title="Cartão de crédito" note="Renova sozinho" />
                  <MethodOption
                    active={method === "pix"}
                    onClick={() => setMethod("pix")}
                    title="Pix"
                    note={cycle === "anual" ? "Paga 1 ano" : "Paga 30 dias"}
                  />
                </div>

                <div className="mt-6">
                  {method === "cartao" ? (
                    <Elements
                      key={`${plan.id}-${cycle}-${cents}`}
                      stripe={stripePromise}
                      options={{
                        mode: "subscription",
                        amount: cents,
                        currency: "brl",
                        allowedPaymentMethodTypes: ["card"],
                        appearance,
                        locale: "pt-BR",
                      }}
                    >
                      <CardForm
                        plan={plan}
                        cycle={cycle}
                        label={`Assinar por ${formatPrice(cents)} ${per}`}
                        onPaid={finish}
                        email={user?.email}
                        coupon={couponCode}
                      />
                    </Elements>
                  ) : (
                    <PixForm
                      key={`${plan.id}-${cycle}-${cents}`}
                      plan={plan}
                      cycle={cycle}
                      cents={cents}
                      email={user?.email}
                      coupon={couponCode}
                      onPaid={finish}
                    />
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function MethodOption({ active, onClick, title, note }: { active: boolean; onClick: () => void; title: string; note: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`flex flex-col items-start rounded-xl border px-4 py-3 text-left transition-[border-color,background-color] ${
        active ? "border-blue-bright bg-blue-tint" : "border-line-strong hover:border-blue-bright/60 hover:bg-paper"
      }`}
    >
      <span className="flex w-full items-center justify-between gap-2 text-[14.5px] font-semibold text-ink">
        {title}
        <span
          aria-hidden="true"
          className={`grid size-4 place-items-center rounded-full border ${active ? "border-blue-bright bg-blue-bright" : "border-line-strong"}`}
        >
          {active && <span className="size-1.5 rounded-full bg-night" />}
        </span>
      </span>
      <span className="mt-0.5 text-[12.5px] text-muted">{note}</span>
    </button>
  );
}

function Summary({
  plan,
  cycle,
  onCycle,
  method,
  cents,
  fullCents,
  per,
}: {
  plan: PlanInfo;
  cycle: BillingCycle;
  onCycle: (c: BillingCycle) => void;
  method: Method;
  cents: number;
  fullCents: number;
  per: string;
}) {
  const coupon = useCoupon();
  const month = couponPrice(coupon, plan.id, "mensal", plan.priceMonthCents) ?? plan.priceMonthCents;
  const year = plan.priceYearCents ? (couponPrice(coupon, plan.id, "anual", plan.priceYearCents) ?? plan.priceYearCents) : null;
  const monthlyOnYear = year ? Math.round(year / 12) : null;
  return (
    <section aria-labelledby="resumo-titulo" className="lg:pt-1">
      <h2 id="resumo-titulo" className="text-[13.5px] font-medium text-muted">
        Seu pedido
      </h2>
      <p className="mt-2 text-[28px] font-semibold leading-tight tracking-[-0.03em] text-ink">Plano {plan.name}</p>
      <p className="mt-1 text-[14.5px] text-ink-soft">{plan.pitch}</p>

      {plan.priceYearCents !== null && (
        <div role="radiogroup" aria-label="Período" className="mt-6 grid grid-cols-2 gap-2">
          {(["mensal", "anual"] as const).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={cycle === c}
              onClick={() => onCycle(c)}
              className={`rounded-xl border px-4 py-3 text-left transition-[border-color,background-color] ${
                cycle === c ? "border-blue-bright bg-blue-tint" : "border-line-strong hover:bg-paper"
              }`}
            >
              <span className="block text-[14.5px] font-semibold text-ink">{c === "mensal" ? "Mensal" : "Anual"}</span>
              <span className="block text-[12.5px] text-muted tabular-nums">
                {c === "mensal" ? `${formatPrice(month)} por mês` : `${formatPrice(monthlyOnYear!)} por mês · 2 meses grátis`}
              </span>
            </button>
          ))}
        </div>
      )}

      <ul className="mt-6 space-y-2 text-[14.5px] text-ink">
        {planFeatures(plan).map((f) => (
          <li key={f} className="flex gap-2.5">
            <IconCheck size={18} className="mt-0.5 shrink-0 text-blue-ink" />
            {f}
          </li>
        ))}
      </ul>

      <dl className="mt-6 space-y-2 border-t border-line pt-5 text-[14.5px]">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-ink-soft">Total hoje</dt>
          <dd className="flex items-baseline gap-2 text-[24px] font-semibold tracking-[-0.03em] text-ink tabular-nums">
            {cents < fullCents && (
              <s className="text-[15px] font-normal tracking-normal text-muted">
                <span className="sr-only">De </span>
                {formatPrice(fullCents)}
              </s>
            )}
            {formatPrice(cents)}
          </dd>
        </div>
        <div className="text-[13.5px] leading-relaxed text-muted">
          {method === "cartao"
            ? `Depois, ${formatPrice(cents)} ${per}, no mesmo cartão. Cancele quando quiser na página Planos, sem multa.`
            : `Libera ${cycle === "anual" ? "1 ano" : "30 dias"} do plano. Não renova sozinho: para continuar, pague de novo na página Planos.`}
        </div>
      </dl>

      <CouponField className="mt-5" />

      <p className="mt-5 flex gap-2.5 text-[13px] leading-relaxed text-muted">
        <svg viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="9" width="12" height="8" rx="2" />
          <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
        </svg>
        Pagamento processado pela Stripe. Os dados do cartão vão direto para ela e não passam pelos servidores do Fluxen Radar.
      </p>
    </section>
  );
}

function Offline({ plan, cycle, email }: { plan: PlanInfo; cycle: BillingCycle; email?: string | null }) {
  return (
    <div className="mt-4 space-y-4 text-[14.5px] leading-relaxed text-ink-soft">
      <p>O pagamento on-line ainda não está ligado. Fale com a gente pelo WhatsApp e liberamos o plano na hora.</p>
      <a
        href={checkoutTarget(plan, cycle, email).href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-11 items-center justify-center rounded-xl bg-blue px-5 text-[15px] font-semibold text-white hover:bg-blue-strong"
      >
        Assinar pelo WhatsApp
      </a>
    </div>
  );
}

function Success({ plan, pending, confirmed }: { plan: PlanInfo; pending: boolean; confirmed: boolean }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center sm:py-24" role="status" aria-live="polite">
      {pending ? (
        <>
          <span className="size-12 animate-spin rounded-full border-[3px] border-line-strong border-t-blue-bright motion-reduce:animate-none" aria-hidden="true" />
          <p className="mt-6 text-[20px] font-semibold tracking-[-0.02em] text-ink">Conferindo o pagamento…</p>
          <p className="mt-2 text-[14.5px] text-ink-soft">Leva só alguns segundos.</p>
        </>
      ) : (
        <>
          <span className="grid size-14 place-items-center rounded-full bg-blue text-white shadow-[0_12px_30px_-10px_rgba(31,91,255,0.9)]">
            <IconCheck size={28} strokeWidth={2.2} />
          </span>
          <p className="mt-6 text-[24px] font-semibold tracking-[-0.03em] text-ink">
            {confirmed ? `Pronto! O plano ${plan.name} está ativo.` : "Pagamento recebido."}
          </p>
          <p className="mt-2 max-w-[42ch] text-[14.5px] leading-relaxed text-ink-soft">
            {confirmed
              ? "Suas buscas e mensagens com IA já foram liberadas. O recibo chega no seu e-mail."
              : "A confirmação está demorando um pouco. Seu plano aparece na página Planos em alguns minutos."}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/radar"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-blue px-5 text-[15px] font-semibold text-white hover:bg-blue-strong"
            >
              Ir para o Radar
            </Link>
            <Link
              href="/planos"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-line-strong px-5 text-[15px] font-semibold text-ink hover:bg-paper"
            >
              Ver meu plano
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
