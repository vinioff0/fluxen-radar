"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { maskCpfCnpj, onlyDigits, parseCpfCnpj } from "@/lib/documento";
import { formatPrice, type BillingCycle, type PlanInfo } from "@/lib/plans";
import { confirmPaid, ErrorNote, startPayment, type Paid, type StartError } from "./shared";
import { stripePromise, stripeTestMode } from "./stripe-client";

type Qr = { id: string; data: string; image: string; expiresAt: number };
type PixQrAction = { pix_display_qr_code?: { data: string; image_url_svg: string; image_url_png: string; expires_at: number } };

/**
 * Pix: nome e CPF/CNPJ vão direto para a Stripe (exigência do Pix); o Radar não guarda nenhum dos dois.
 * O QR Code aparece aqui mesmo e a página confere o pagamento a cada poucos segundos.
 */
export function PixForm({
  plan,
  cycle,
  cents,
  email,
  coupon,
  start,
  onPaid,
}: {
  plan: PlanInfo;
  cycle: BillingCycle;
  cents: number;
  email?: string | null;
  coupon?: string | null;
  /** Cria o pagamento de outro jeito (troca de plano); sem isto, é a assinatura normal. */
  start?: () => Promise<{ id: string; clientSecret: string }>;
  onPaid: (paid: Paid) => void;
}) {
  const ids = useId();
  const [name, setName] = useState("");
  const [doc, setDoc] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<StartError | null>(null);
  const [qr, setQr] = useState<Qr | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const digits = onlyDigits(doc);
    const testDoc = stripeTestMode && /^0+$/.test(digits) && digits.length === 11;
    if (name.trim().split(/\s+/).length < 2) return setError({ message: "Escreva seu nome completo (ou a razão social)." });
    if (!testDoc && !parseCpfCnpj(doc)) return setError({ message: "Confira o CPF ou CNPJ." });

    setBusy(true);
    setError(null);
    try {
      const stripe = await stripePromise;
      if (!stripe) throw { message: "Pagamento indisponível agora." } satisfies StartError;
      const { id, clientSecret } = start ? await start() : await startPayment(plan, cycle, "pix", coupon);
      const billing = { name: name.trim(), email: email ?? undefined, tax_id: digits };
      const result = await stripe.confirmPixPayment(
        clientSecret,
        // tax_id (CPF/CNPJ) é aceito pela Stripe no Pix, mas ainda não aparece nos tipos do stripe-js.
        { payment_method: { billing_details: billing as { name: string; email?: string } } },
        { handleActions: false },
      );
      if (result.error) throw { message: result.error.message ?? "Não foi possível gerar o Pix." } satisfies StartError;
      const action = (result.paymentIntent?.next_action as PixQrAction | null)?.pix_display_qr_code;
      if (result.paymentIntent?.status === "succeeded") return onPaid({ tipo: "pix", id });
      if (!action) throw { message: "Não foi possível gerar o QR Code. Tente de novo." } satisfies StartError;
      setQr({ id, data: action.data, image: action.image_url_svg, expiresAt: action.expires_at * 1000 });
    } catch (err) {
      setError(err && typeof err === "object" && "message" in err ? (err as StartError) : { message: "Não foi possível gerar o Pix." });
    } finally {
      setBusy(false);
    }
  }

  if (qr) return <PixQr qr={qr} cents={cents} onPaid={onPaid} onRestart={() => setQr(null)} />;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <label htmlFor={`${ids}-nome`} className="block text-[13.5px] font-medium text-ink-soft">
          Nome completo ou razão social
        </label>
        <input
          id={`${ids}-nome`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          className="field mt-1.5"
          required
        />
      </div>
      <div>
        <label htmlFor={`${ids}-doc`} className="block text-[13.5px] font-medium text-ink-soft">
          CPF ou CNPJ
        </label>
        <input
          id={`${ids}-doc`}
          value={doc}
          onChange={(e) => setDoc(maskCpfCnpj(e.target.value))}
          inputMode="numeric"
          autoComplete="off"
          className="field mt-1.5 tabular-nums"
          aria-describedby={`${ids}-doc-nota`}
          required
        />
        <p id={`${ids}-doc-nota`} className="mt-1.5 text-[12.5px] text-muted">
          Exigido pelo Pix. Vai só para a Stripe; o Radar não guarda.
          {stripeTestMode && " Modo de teste: use 000.000.000-00."}
        </p>
      </div>

      {error && <ErrorNote error={error} plan={plan} cycle={cycle} email={email} />}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-blue text-[15.5px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_24px_-12px_rgba(31,91,255,0.9)] transition-[background-color,transform] hover:bg-blue-strong active:scale-[0.99] disabled:opacity-60"
      >
        {busy ? "Gerando o Pix…" : `Gerar Pix de ${formatPrice(cents)}`}
      </button>
      <p className="text-center text-[12.5px] leading-relaxed text-muted">
        O código vale por 1 hora. Ao pagar, você concorda com os{" "}
        <a href="/termos" target="_blank" className="underline underline-offset-2 hover:text-ink">
          Termos de uso
        </a>
        .
      </p>
    </form>
  );
}

function PixQr({ qr, cents, onPaid, onRestart }: { qr: Qr; cents: number; onPaid: (paid: Paid) => void; onRestart: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const paidRef = useRef(false);
  const left = Math.max(0, qr.expiresAt - now);
  const expired = left === 0 || failed;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Confere o pagamento a cada 4 s enquanto o código vale.
  useEffect(() => {
    if (expired) return;
    let alive = true;
    const check = async () => {
      const status = await confirmPaid({ tipo: "pix", id: qr.id });
      if (!alive || paidRef.current) return;
      if (status === "pago") {
        paidRef.current = true;
        onPaid({ tipo: "pix", id: qr.id });
      } else if (status === "falhou") setFailed(true);
    };
    const t = setInterval(check, 4000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [qr.id, expired, onPaid]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(qr.data);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  const mm = String(Math.floor(left / 60000)).padStart(2, "0");
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, "0");

  if (expired) {
    return (
      <div className="rounded-2xl border border-line bg-paper p-5 text-center">
        <p className="text-[16px] font-semibold text-ink">O código Pix expirou.</p>
        <p className="mt-1.5 text-[14px] text-ink-soft">Nada foi cobrado. Gere um código novo para pagar.</p>
        <button
          type="button"
          onClick={onRestart}
          className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-blue px-5 text-[15px] font-semibold text-white hover:bg-blue-strong"
        >
          Gerar novo Pix
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center text-center">
      <p className="text-[15px] text-ink-soft">
        Pague <span className="font-semibold text-ink tabular-nums">{formatPrice(cents)}</span> no app do seu banco.
      </p>
      <div className="mt-4 rounded-2xl bg-white p-3 shadow-[0_20px_40px_-24px_rgba(31,91,255,0.7)]">
        {/* QR gerado pela Stripe (SVG remoto); next/image não ajuda aqui. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr.image} alt="QR Code do Pix" width={208} height={208} className="size-52" />
      </div>
      <p className="mt-3 text-[13px] text-muted tabular-nums" aria-live="off">
        Vale por {mm}:{ss}
      </p>

      <div className="mt-5 w-full">
        <label htmlFor="pix-copia-cola" className="block text-left text-[13.5px] font-medium text-ink-soft">
          Pix copia e cola
        </label>
        <div className="mt-1.5 flex gap-2">
          <input id="pix-copia-cola" readOnly value={qr.data} onFocus={(e) => e.currentTarget.select()} className="field min-w-0 flex-1 font-mono text-[12.5px]" />
          <button
            type="button"
            onClick={copy}
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-line-strong px-4 text-[14px] font-semibold text-ink hover:bg-paper"
          >
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
      </div>

      <p className="mt-5 flex items-center gap-2.5 text-[14px] text-ink-soft" role="status" aria-live="polite">
        <span className="relative flex size-2.5" aria-hidden="true">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-signal/70 motion-reduce:animate-none" />
          <span className="relative inline-flex size-2.5 rounded-full bg-signal" />
        </span>
        Aguardando o pagamento. Esta tela atualiza sozinha.
      </p>
      <button type="button" onClick={onRestart} className="mt-3 rounded text-[13px] text-muted underline-offset-2 hover:text-ink hover:underline">
        Voltar e trocar a forma de pagamento
      </button>
    </div>
  );
}
