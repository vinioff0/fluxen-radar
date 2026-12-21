"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { refreshUsage } from "@/components/radar/usage-store";
import { shownEnd, type Usage } from "@/lib/plans";

/** Ações de quem paga no cartão: atualizar o cartão, resolver cobrança recusada e desfazer o cancelamento. */

const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric" });

async function post<T>(url: string, body?: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  }).catch(() => null);
  const data = (await res?.json().catch(() => null)) as (T & { erro?: string }) | null | undefined;
  if (!res?.ok || !data) throw new Error(data?.erro ?? "Sem resposta agora. Confira sua internet e tente de novo.");
  return data;
}

const messageOf = (err: unknown) => (err instanceof Error ? err.message : "Não foi possível concluir agora. Tente de novo.");

/** Abre a página segura da Stripe para trocar o cartão. */
export function UpdateCardButton({ primary = false }: { primary?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Voltar pelo botão do navegador pode reabrir a página guardada, com o botão ainda ocupado.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => e.persisted && setBusy(false);
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  async function open() {
    setBusy(true);
    setError(null);
    try {
      const { url } = await post<{ url: string }>("/api/assinatura/cartao", { acao: "atualizar" });
      window.location.assign(url);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        disabled={busy}
        className={`inline-flex h-10 items-center rounded-xl px-4 text-[14px] font-semibold disabled:opacity-60 ${
          primary ? "bg-blue text-white hover:bg-blue-strong" : "border border-line-strong text-ink hover:bg-paper"
        }`}
      >
        {busy ? "Abrindo…" : "Atualizar cartão"}
      </button>
      {error && (
        <p role="alert" className="w-full text-[13.5px] text-danger">
          {error}
        </p>
      )}
    </>
  );
}

/** Cobrança recusada: o que houve e como resolver. */
export function OverdueNotice() {
  return (
    <div role="alert" className="mt-4 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3.5 text-[14px] leading-relaxed text-warn">
      <p>A cobrança do seu cartão não passou. Atualize o cartão e tentamos a cobrança de novo na hora.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <UpdateCardButton primary />
      </div>
    </div>
  );
}

/** Assinatura cancelada, ainda no período pago: permite voltar atrás. */
export function KeepSubscription({ usage }: { usage: Usage }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = shownEnd(usage);
  const until = end ? dateFormat.format(new Date(end)) : null;

  async function keep() {
    setBusy(true);
    setError(null);
    try {
      await post("/api/assinatura/manter");
      refreshUsage();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-line bg-paper px-4 py-3.5 text-[14px] leading-relaxed text-ink-soft">
      <p role="status">
        Assinatura cancelada. Você continua com o {usage.planName}
        {until ? ` até ${until}` : " até o fim do período pago"}. Se mantiver, ela volta a renovar nessa data e nada é cobrado hoje.
      </p>
      <button
        type="button"
        onClick={keep}
        disabled={busy}
        className="mt-3 inline-flex h-10 items-center rounded-xl bg-blue px-4 text-[14px] font-semibold text-white hover:bg-blue-strong disabled:opacity-60"
      >
        {busy ? "Salvando…" : "Manter minha assinatura"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-[13.5px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

type Retry = { situacao: "em_dia" | "pago" | "recusado"; fatura?: string | null };

/** Na volta da página da Stripe (/conta?cartao=ok): cobra o que estava pendente e conta o resultado. */
export function CardReturnNotice() {
  const params = useSearchParams();
  const router = useRouter();
  const returned = params.get("cartao") === "ok";
  const started = useRef(false);
  const [result, setResult] = useState<Retry | { situacao: "erro" } | null>(null);

  useEffect(() => {
    if (!returned || started.current) return;
    started.current = true;
    post<Retry>("/api/assinatura/cartao", { acao: "cobrar" })
      .then((r) => {
        setResult(r);
        refreshUsage();
      })
      .catch(() => setResult({ situacao: "erro" }))
      // Recarregar a página não tenta cobrar outra vez.
      .finally(() => router.replace("/conta"));
  }, [returned, router]);

  if (!result && !returned) return null;
  const refused = result?.situacao === "recusado";
  const bad = refused || result?.situacao === "erro";
  const text = !result
    ? "Conferindo seu cartão…"
    : result.situacao === "pago"
      ? "Cartão atualizado e cobrança paga. Seu plano está em dia."
      : result.situacao === "em_dia"
        ? "Cartão atualizado. Ele vale a partir da próxima cobrança."
        : refused
          ? "O cartão foi atualizado, mas a cobrança ainda não passou. O banco pode pedir uma confirmação sua."
          : "O cartão foi atualizado, mas não conseguimos conferir a cobrança pendente. Veja a situação do seu plano abaixo.";
  return (
    <div
      role={bad ? "alert" : "status"}
      className={`rounded-xl border px-4 py-3 text-[14px] leading-relaxed lg:col-span-2 ${bad ? "border-warn/40 bg-warn/10 text-warn" : "border-line bg-surface text-ink"}`}
    >
      {text}
      {result?.situacao === "recusado" && result.fatura && (
        <>
          {" "}
          <a href={result.fatura} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">
            Abrir a fatura para pagar
          </a>
        </>
      )}
    </div>
  );
}
