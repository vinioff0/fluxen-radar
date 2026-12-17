"use client";

import { useId, useState, useSyncExternalStore, type FormEvent } from "react";
import type { BillingCycle, PlanId } from "@/lib/plans";

/**
 * Cupom de desconto no navegador: o código digitado fica guardado (localStorage) para seguir
 * da página de apresentação até o pagamento, passando pela criação da conta.
 * Aqui só se MOSTRA o preço com desconto; quem decide o valor cobrado é o servidor (/api/assinatura).
 */

type Prices = Partial<Record<PlanId, Partial<Record<BillingCycle, number>>>>;
export type CouponState =
  | { status: "idle" }
  | { status: "checking"; code: string }
  | { status: "valid"; code: string; prices: Prices; remaining: number; total: number }
  | { status: "invalid"; code: string; message: string };

const KEY = "fluxen-radar:cupom";
const IDLE: CouponState = { status: "idle" };
let state: CouponState = IDLE;
let loaded = false;
const listeners = new Set<() => void>();

function set(next: CouponState) {
  state = next;
  listeners.forEach((l) => l());
}

function remember(code: string | null) {
  try {
    if (code) window.localStorage.setItem(KEY, code);
    else window.localStorage.removeItem(KEY);
  } catch {
    /* sem armazenamento: vale só nesta página */
  }
}

/** Confere o cupom no servidor. Sem código: traz o cupom que a conta logada já usou (renovação). */
export async function applyCoupon(raw: string | null) {
  const code = raw?.trim().toUpperCase().replace(/\s+/g, "") ?? "";
  if (code) set({ status: "checking", code });
  try {
    const res = await fetch(`/api/cupom${code ? `?codigo=${encodeURIComponent(code)}` : ""}`, { cache: "no-store" });
    const data = (await res.json().catch(() => ({}))) as {
      valido?: boolean;
      codigo?: string;
      precos?: Prices;
      restantes?: number;
      total?: number;
      erro?: string;
    };
    if (data.valido && data.codigo && data.precos) {
      remember(data.codigo);
      set({ status: "valid", code: data.codigo, prices: data.precos, remaining: data.restantes ?? 0, total: data.total ?? 0 });
      return true;
    }
    if (code) {
      remember(null);
      set({ status: "invalid", code, message: data.erro ?? "Este cupom não existe." });
    }
    return false;
  } catch {
    if (code) set({ status: "invalid", code, message: "Não foi possível conferir o cupom agora. Tente de novo." });
    return false;
  }
}

export function clearCoupon() {
  remember(null);
  set(IDLE);
}

function load() {
  if (loaded) return;
  loaded = true;
  let saved: string | null = null;
  try {
    saved = new URLSearchParams(window.location.search).get("cupom") ?? window.localStorage.getItem(KEY);
  } catch {
    saved = null;
  }
  void applyCoupon(saved);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  queueMicrotask(load);
  return () => {
    listeners.delete(listener);
  };
}

export function useCoupon() {
  return useSyncExternalStore(subscribe, () => state, () => IDLE);
}

/** Preço com o cupom para o plano e período (null: sem desconto). */
export function couponPrice(c: CouponState, plan: PlanId, cycle: BillingCycle, full: number): number | null {
  if (c.status !== "valid") return null;
  const v = c.prices[plan]?.[cycle];
  return typeof v === "number" && v > 0 && v < full ? v : null;
}

/** Campo "Tenho um cupom". Compacto até a pessoa abrir; mostra as vagas que restam quando vale. */
export function CouponField({ className = "" }: { className?: string }) {
  const coupon = useCoupon();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    if (await applyCoupon(text)) {
      setText("");
      setOpen(false);
    }
  }

  if (coupon.status === "valid") {
    return (
      <div
        role="status"
        className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-signal/40 bg-signal/10 px-4 py-3 text-[14px] text-ink ${className}`}
      >
        <p className="leading-relaxed">
          Cupom <span className="font-semibold">{coupon.code}</span> aplicado.{" "}
          <span className="text-ink-soft">
            {coupon.remaining > 0
              ? `Restam ${coupon.remaining} de ${coupon.total} vagas.`
              : "Seu desconto continua enquanto você seguir assinando."}
          </span>
        </p>
        <button type="button" onClick={clearCoupon} className="rounded text-[13.5px] font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline">
          Remover
        </button>
      </div>
    );
  }

  if (!open && coupon.status !== "invalid") {
    return (
      <div className={className}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded text-[14px] font-medium text-blue-ink underline-offset-4 hover:underline"
        >
          Tenho um cupom de desconto
        </button>
      </div>
    );
  }

  const busy = coupon.status === "checking";
  return (
    <form onSubmit={submit} className={className} noValidate>
      <label htmlFor={id} className="block text-[13.5px] font-medium text-ink-soft">
        Cupom de desconto
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="Digite o cupom"
          aria-invalid={coupon.status === "invalid"}
          aria-describedby={coupon.status === "invalid" ? `${id}-erro` : undefined}
          className="h-11 min-w-0 flex-1 rounded-xl border border-line-strong bg-surface px-3.5 text-[15px] uppercase text-ink placeholder:normal-case placeholder:text-muted focus:border-blue-bright focus:outline-none focus:ring-3 focus:ring-blue-bright/30"
        />
        <button
          type="submit"
          disabled={busy || !text.trim()}
          className="inline-flex h-11 shrink-0 items-center rounded-xl bg-blue px-4 text-[14.5px] font-semibold text-white transition-colors hover:bg-blue-strong disabled:opacity-60"
        >
          {busy ? "Conferindo…" : "Aplicar"}
        </button>
      </div>
      {coupon.status === "invalid" && (
        <p id={`${id}-erro`} role="alert" className="mt-2 text-[13.5px] text-danger">
          {coupon.message}
        </p>
      )}
    </form>
  );
}
