"use client";

import Link from "next/link";
import { Suspense, useEffect, useId, useState, type ReactNode } from "react";
import { useUser } from "@/components/auth/use-user";
import { CardReturnNotice, KeepSubscription, OverdueNotice, UpdateCardButton } from "@/components/plans/card-actions";
import { CancelSubscription } from "@/components/plans/plans-view";
import { useSavedLeads } from "@/components/radar/leads-store";
import { saveProfile, useProfile } from "@/components/radar/profile-store";
import { useUsage } from "@/components/radar/usage-store";
import { formatPrice, shownEnd } from "@/lib/plans";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";

/** Página Conta e pagamentos: preferências, acesso, plano, histórico de pagamentos e seus dados (LGPD). */

const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
const shortDate = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" });

type Payment = { id: string; data: string; descricao: string; valor: number; metodo: "cartao" | "pix"; recibo: string | null };

const inputClass =
  "mt-1.5 h-11 w-full rounded-xl border border-line-strong bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted focus:border-blue-bright focus:outline-none focus:ring-3 focus:ring-blue-bright/30";

function Card({ title, children, id }: { title: string; children: ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="rounded-3xl border border-line bg-surface p-5 sm:p-7">
      <h2 id={id} className="text-[18px] font-semibold tracking-[-0.02em] text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function AccountView() {
  return (
    <div className="scroll-thin h-full overflow-y-auto">
      <header className="flex h-16 items-center border-b border-line bg-surface px-4 sm:px-6">
        <h1 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">Conta e pagamentos</h1>
      </header>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
        <Suspense fallback={null}>
          <CardReturnNotice />
        </Suspense>
        <div className="space-y-4">
          <Preferences />
          <Payments />
        </div>
        <div className="space-y-4">
          <PlanCard />
          <Access />
          <YourData />
        </div>
      </div>
    </div>
  );
}

function Preferences() {
  const { status, profile } = useProfile();
  const ids = useId();
  const [touched, setTouched] = useState(false);
  const ready = status === "ready";
  return (
    <Card title="Preferências" id={`${ids}-t`}>
      <p className="mt-1 text-[14px] text-ink-soft">Usadas nas mensagens com IA e nas mensagens prontas. Salvam sozinhas.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${ids}-nome`} className="block text-[13.5px] font-medium text-ink-soft">
            Seu nome ou empresa (vai nas mensagens)
          </label>
          <input
            id={`${ids}-nome`}
            className={inputClass}
            disabled={!ready}
            value={profile.sellerName}
            maxLength={80}
            onChange={(e) => {
              setTouched(true);
              saveProfile({ sellerName: e.target.value });
            }}
          />
        </div>
        <div>
          <label htmlFor={`${ids}-oferta`} className="block text-[13.5px] font-medium text-ink-soft">
            O que você vende
          </label>
          <input
            id={`${ids}-oferta`}
            className={inputClass}
            disabled={!ready}
            value={profile.offer}
            maxLength={160}
            placeholder="Ex.: sites para comércio local"
            onChange={(e) => {
              setTouched(true);
              saveProfile({ offer: e.target.value });
            }}
          />
        </div>
      </div>
      <p className="mt-4 text-[13.5px] text-muted">
        Cidade inicial do Radar:{" "}
        <span className="text-ink">{profile.homeCity ? `${profile.homeCity}${profile.homeUf ? ` (${profile.homeUf})` : ""}` : "não definida"}</span>
      </p>
      <p role="status" className="mt-2 min-h-5 text-[13px] text-muted">
        {touched ? "Alterações salvas automaticamente." : ""}
      </p>
    </Card>
  );
}

function PlanCard() {
  const usage = useUsage();
  const ids = useId();
  const u = usage.status === "ready" ? usage.usage : null;
  const [method, setMethod] = useState<string | null>(null);
  const [overdue, setOverdue] = useState(false);
  const planKey = u ? `${u.planId}-${u.status}-${u.periodEnd}` : "";

  useEffect(() => {
    if (!planKey) return;
    let alive = true;
    fetch("/api/assinatura")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { metodo?: string | null; pendente?: boolean } | null) => {
        if (!alive) return;
        setMethod(d?.metodo ?? null);
        setOverdue(Boolean(d?.pendente));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [planKey]);

  const paid = Boolean(u && u.planId !== "gratis");
  const late = overdue || u?.status === "atrasada";
  const end = u ? shownEnd(u) : null;
  const methodLabel = method === "cartao" ? "Cartão de crédito" : method === "pix" ? "Pix" : method === "manual" ? "Liberado pelo atendimento" : null;

  return (
    <Card title="Plano" id={`${ids}-t`}>
      {!u ? (
        <span className="mt-4 block h-16 animate-pulse rounded-xl bg-paper motion-reduce:animate-none" aria-busy="true" />
      ) : (
        <>
          <p className="mt-3 text-[24px] font-semibold tracking-[-0.03em] text-ink">{u.planName}</p>
          <dl className="mt-3 space-y-1.5 text-[14px]">
            {paid && u.priceCents !== null && u.priceCents > 0 && (
              <Row label="Valor">
                {formatPrice(u.priceCents)} {u.billingCycle === "anual" ? "por ano" : "por mês"}
              </Row>
            )}
            {paid && methodLabel && <Row label="Pagamento">{methodLabel}</Row>}
            {paid && end && (
              <Row label={u.status === "cancelada" || method === "pix" || method === "manual" ? "Acesso até" : u.status === "atrasada" ? "Pendente desde" : "Renova em"}>
                {dateFormat.format(new Date(end))}
              </Row>
            )}
          </dl>
          {!paid && <p className="mt-2 text-[14px] text-ink-soft">Plano grátis: 5 buscas por mês e 3 mensagens com IA para testar.</p>}
          {late && <OverdueNotice />}
          {paid && u.status === "cancelada" && method === "cartao" && <KeepSubscription key={planKey} usage={u} />}
          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href="/planos"
              className="inline-flex h-10 items-center rounded-xl bg-blue px-4 text-[14px] font-semibold text-white hover:bg-blue-strong"
            >
              {paid ? "Ver planos" : "Assinar um plano"}
            </Link>
            {paid && u.status === "ativa" && method === "cartao" && <UpdateCardButton />}
            {paid && method === "pix" && (
              <Link
                href={`/assinar?plano=${u.planId}&ciclo=${u.billingCycle ?? "mensal"}&metodo=pix`}
                className="inline-flex h-10 items-center rounded-xl border border-line-strong px-4 text-[14px] font-semibold text-ink hover:bg-paper"
              >
                Renovar pelo Pix
              </Link>
            )}
          </div>
          {paid && u.status && u.status !== "cancelada" && method === "cartao" && <CancelSubscription usage={u} />}
        </>
      )}
    </Card>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right text-ink tabular-nums">{children}</dd>
    </div>
  );
}

function Payments() {
  const ids = useId();
  const [state, setState] = useState<{ status: "loading" } | { status: "ready"; items: Payment[] } | { status: "error"; message: string }>({
    status: "loading",
  });

  useEffect(() => {
    let alive = true;
    fetch("/api/conta/pagamentos", { cache: "no-store" })
      .then(async (r) => {
        const d = (await r.json().catch(() => ({}))) as { pagamentos?: Payment[]; erro?: string };
        if (!alive) return;
        if (!r.ok) setState({ status: "error", message: d.erro ?? "Não foi possível carregar seus pagamentos." });
        else setState({ status: "ready", items: d.pagamentos ?? [] });
      })
      .catch(() => alive && setState({ status: "error", message: "Não foi possível carregar seus pagamentos." }));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <Card title="Pagamentos" id={`${ids}-t`}>
      {state.status === "loading" ? (
        <div className="mt-4 space-y-2" aria-busy="true">
          {[0, 1].map((i) => (
            <span key={i} className="block h-12 animate-pulse rounded-xl bg-paper motion-reduce:animate-none" />
          ))}
        </div>
      ) : state.status === "error" ? (
        <p role="alert" className="mt-3 text-[14px] text-danger">
          {state.message}
        </p>
      ) : state.items.length === 0 ? (
        <p className="mt-3 text-[14px] text-ink-soft">Nenhum pagamento ainda.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {state.items.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-[14px]">
              <div className="min-w-0">
                <p className="truncate text-ink">{p.descricao}</p>
                <p className="text-[13px] text-muted">
                  {shortDate.format(new Date(p.data))} · {p.metodo === "pix" ? "Pix" : "Cartão"}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-semibold text-ink tabular-nums">{formatPrice(p.valor)}</span>
                {p.recibo && (
                  <a
                    href={p.recibo}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded text-[13.5px] font-medium text-blue-ink underline-offset-4 hover:underline"
                  >
                    Recibo
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Access() {
  const ids = useId();
  const user = useUser();
  const [sent, setSent] = useState<"idle" | "busy" | "ok" | "erro">("idle");

  async function resetPassword() {
    if (!user?.email || !supabaseConfigured) return;
    setSent("busy");
    const { error } = await supabase().auth.resetPasswordForEmail(user.email, {
      redirectTo: `${window.location.origin}/auth/callback?depois=${encodeURIComponent("/redefinir-senha")}`,
    });
    setSent(error ? "erro" : "ok");
  }

  return (
    <Card title="Acesso" id={`${ids}-t`}>
      <p className="mt-3 text-[13.5px] text-muted">E-mail da conta</p>
      <p className="truncate text-[15px] text-ink">{user?.email ?? "Carregando…"}</p>
      <button
        type="button"
        onClick={resetPassword}
        disabled={!user?.email || sent === "busy"}
        className="mt-4 inline-flex h-10 items-center rounded-xl border border-line-strong px-4 text-[14px] font-semibold text-ink hover:bg-paper disabled:opacity-60"
      >
        {sent === "busy" ? "Enviando…" : "Trocar senha"}
      </button>
      <p role="status" className="mt-2 text-[13px] text-ink-soft">
        {sent === "ok" ? "Enviamos um link para o seu e-mail. Abra e escolha a nova senha." : sent === "erro" ? "Não foi possível enviar agora. Tente de novo." : ""}
      </p>
    </Card>
  );
}

function YourData() {
  const ids = useId();
  const leads = useSavedLeads();
  const { profile } = useProfile();
  const user = useUser();
  const [step, setStep] = useState<"idle" | "confirm" | "busy">("idle");
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);

  function download() {
    const data = {
      conta: { email: user?.email ?? null },
      perfil: profile,
      leads,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "meus-dados-fluxen-radar.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function remove() {
    setStep("busy");
    setError(null);
    try {
      const res = await fetch("/api/conta/excluir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmacao: typed.trim().toUpperCase() }),
      });
      const d = (await res.json().catch(() => ({}))) as { erro?: string };
      if (!res.ok) throw new Error(d.erro ?? "Não foi possível excluir agora.");
      if (supabaseConfigured) await supabase().auth.signOut().catch(() => {});
      // Recarga completa de propósito: limpa da memória os dados da conta apagada.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível excluir agora.");
      setStep("confirm");
    }
  }

  return (
    <Card title="Seus dados" id={`${ids}-t`}>
      <button
        type="button"
        onClick={download}
        className="mt-4 rounded text-[14.5px] font-semibold text-blue-ink underline-offset-4 hover:underline"
      >
        Baixar todos os meus dados
      </button>
      <p className="mt-1 text-[13px] text-muted">Perfil e leads salvos, num arquivo JSON.</p>

      <div className="mt-6 rounded-2xl border border-danger/40 p-4">
        {step === "idle" ? (
          <>
            <button type="button" onClick={() => setStep("confirm")} className="rounded text-[14.5px] font-semibold text-danger underline-offset-4 hover:underline">
              Excluir minha conta
            </button>
            <p className="mt-1 text-[13px] text-muted">Apaga a conta, os leads e cancela a cobrança. Não dá para desfazer.</p>
          </>
        ) : (
          <>
            <label htmlFor={`${ids}-x`} className="block text-[14px] leading-relaxed text-ink">
              Isso apaga sua conta e seus {leads.length} leads e encerra a cobrança na hora. Digite <span className="font-semibold">EXCLUIR</span> para confirmar.
            </label>
            <input
              id={`${ids}-x`}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              className={inputClass}
            />
            {error && (
              <p role="alert" className="mt-2 text-[13.5px] text-danger">
                {error}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={remove}
                disabled={typed.trim().toUpperCase() !== "EXCLUIR" || step === "busy"}
                className="inline-flex h-10 items-center rounded-xl border border-danger/60 px-4 text-[14px] font-semibold text-danger hover:bg-danger/10 disabled:opacity-50"
              >
                {step === "busy" ? "Excluindo…" : "Excluir de vez"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("idle");
                  setTyped("");
                  setError(null);
                }}
                disabled={step === "busy"}
                className="inline-flex h-10 items-center rounded-xl px-4 text-[14px] font-medium text-ink-soft hover:text-ink"
              >
                Manter minha conta
              </button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
