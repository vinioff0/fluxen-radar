"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatPrice, planInfo } from "@/lib/plans";
import { IconSearch } from "@/components/radar/icons";
import { Button, cx, SelectField } from "@/components/radar/ui";

/* Painel do dono: números do SaaS e gestão das contas. Os dados vêm de /api/admin/resumo,
   que só responde para a conta de dono (ADMIN_EMAILS no servidor). */

type Conta = {
  id: string;
  email: string;
  criadaEm: string;
  ultimoAcesso: string | null;
  confirmada: boolean;
  plano: string;
  status: "ativa" | "cancelada" | "atrasada" | null;
  ciclo: "mensal" | "anual" | null;
  precoCents: number;
  fim: string | null;
  metodo: "cartao" | "pix" | "manual" | null;
  buscasMes: number;
  iaMes: number;
  leads: number;
  oferta: string;
};

type Resumo = {
  geradoEm: string;
  totais: {
    contas: number;
    novas7: number;
    novas30: number;
    ativas7: number;
    pagantes: number;
    cortesias: number;
    porPlano: Record<string, number>;
    porMetodo: Record<string, number>;
    vaoCancelar: number;
    atrasadas: number;
    vencemEm7: number;
    receitaMensalCents: number;
    buscasMes: number;
    iaMes: number;
    leads: number;
  };
  contas: Conta[];
  cupom?: { codigo: string; usados: number; total: number } | null;
};

type Filtro = "todas" | "pagantes" | "gratis" | "cortesia" | "atencao";

const day = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
const METODO: Record<string, string> = { cartao: "cartão", pix: "Pix", manual: "liberado por você" };

function since(iso: string | null, ref: string) {
  if (!iso) return "nunca entrou";
  const days = Math.floor((new Date(ref).getTime() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "hoje" : days === 1 ? "ontem" : `há ${days} dias`;
}

function needsAttention(c: Conta, ref: string) {
  if (c.status === "atrasada" || c.status === "cancelada") return true;
  return Boolean(c.fim && c.metodo === "pix" && new Date(c.fim).getTime() - new Date(ref).getTime() <= 7 * 86_400_000);
}

export function AdminView() {
  const [data, setData] = useState<Resumo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    return fetch("/api/admin/resumo", { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.erro ?? "Não foi possível carregar.");
        setData(body as Resumo);
        setError(null);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/resumo", { cache: "no-store" })
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!active) return;
        if (!r.ok) setError(body.erro ?? "Não foi possível carregar.");
        else setData(body as Resumo);
      })
      .catch(() => active && setError("Sem conexão. Tente de novo."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const contas = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return data.contas.filter((c) => {
      if (q && !c.email.toLowerCase().includes(q) && !c.oferta.toLowerCase().includes(q)) return false;
      if (filtro === "pagantes") return c.precoCents > 0;
      if (filtro === "gratis") return c.plano === "gratis";
      if (filtro === "cortesia") return c.plano !== "gratis" && c.precoCents === 0;
      if (filtro === "atencao") return needsAttention(c, data.geradoEm);
      return true;
    });
  }, [data, query, filtro]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex min-h-16 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-3 sm:px-6">
        <div className="flex items-baseline gap-3">
          <h1 className="text-lg font-semibold tracking-[-0.02em] text-ink">Administração</h1>
          {data && <span className="text-[12.5px] text-muted">Atualizado às {time.format(new Date(data.geradoEm))}</span>}
        </div>
        <Button size="sm" onClick={() => void load()} disabled={loading}>
          {loading ? "Atualizando…" : "Atualizar"}
        </Button>
      </header>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto bg-paper">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
          {error && (
            <p role="alert" className="mb-5 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-[13.5px] text-danger">
              {error}
            </p>
          )}

          {!data && loading && <p className="text-[14px] text-muted">Carregando os números…</p>}

          {data && (
            <>
              <Overview data={data} />

              <section aria-labelledby="contas-titulo" className="mt-10">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2 id="contas-titulo" className="text-[16px] font-semibold tracking-[-0.01em] text-ink">
                    Contas <span className="ml-1 font-mono text-[13px] font-normal tabular-nums text-muted">{contas.length}</span>
                  </h2>
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    <label className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
                      <span className="sr-only">Buscar conta por e-mail ou pelo que vende</span>
                      <IconSearch size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                      <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Buscar por e-mail ou oferta"
                        className="field h-10 w-full pl-9"
                      />
                    </label>
                    <SelectField
                      aria-label="Filtrar contas"
                      value={filtro}
                      onChange={(e) => setFiltro(e.target.value as Filtro)}
                      className="w-44 [&_select]:h-10"
                    >
                      <option value="todas">Todas</option>
                      <option value="pagantes">Pagantes</option>
                      <option value="gratis">Plano grátis</option>
                      <option value="cortesia">Liberadas por você</option>
                      <option value="atencao">Precisam de atenção</option>
                    </SelectField>
                  </div>
                </div>

                {contas.length === 0 ? (
                  <p className="mt-4 rounded-2xl border border-line bg-surface px-5 py-8 text-center text-[14px] text-muted">
                    Nenhuma conta com esse filtro.
                  </p>
                ) : (
                  <ul className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface">
                    {contas.map((c) => (
                      <AccountRow
                        key={c.id}
                        conta={c}
                        ref_={data.geradoEm}
                        open={open === c.id}
                        onToggle={() => setOpen((o) => (o === c.id ? null : c.id))}
                        onChanged={() => void load()}
                      />
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Números ------------------------------ */

function Figure({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "warn" | "good" }) {
  return (
    <div className="px-4 py-4 sm:px-5">
      <p className="text-[12.5px] text-muted">{label}</p>
      <p
        className={cx(
          "mt-1 font-mono text-[22px] font-semibold tabular-nums tracking-[-0.02em]",
          tone === "warn" ? "text-warn" : tone === "good" ? "text-signal" : "text-ink",
        )}
      >
        {value}
      </p>
      {note && <p className="mt-0.5 text-[12px] text-muted">{note}</p>}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="rounded-2xl border border-line bg-surface">
      <h2 className="border-b border-line px-4 py-2.5 text-[13px] font-semibold text-ink-soft sm:px-5">{title}</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3">{children}</div>
    </section>
  );
}

function Overview({ data }: { data: Resumo }) {
  const t = data.totais;
  const conversao = t.contas ? Math.round((t.pagantes / t.contas) * 1000) / 10 : 0;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Group title="Dinheiro">
        <Figure label="Receita mensal estimada" value={formatPrice(t.receitaMensalCents)} note="anuais divididos por 12" tone="good" />
        <Figure
          label="Pagantes"
          value={String(t.pagantes)}
          note={`Essencial ${t.porPlano.essencial ?? 0} · Pro ${t.porPlano.pro ?? 0}`}
        />
        <Figure label="Conversão" value={`${conversao.toLocaleString("pt-BR")}%`} note="pagantes ÷ contas" />
        {data.cupom && (
          <Figure label={`Cupom ${data.cupom.codigo}`} value={`${data.cupom.usados} de ${data.cupom.total}`} note="assinaturas pagas com o cupom" />
        )}
      </Group>
      <Group title="Contas">
        <Figure label="Total" value={String(t.contas)} note={`${t.cortesias} liberadas por você`} />
        <Figure label="Novas" value={String(t.novas7)} note={`7 dias · ${t.novas30} em 30 dias`} />
        <Figure label="Entraram na semana" value={String(t.ativas7)} note="fizeram login" />
      </Group>
      <Group title="Precisam de atenção">
        <Figure label="Vão cancelar" value={String(t.vaoCancelar)} note="acesso até o fim do período" tone={t.vaoCancelar ? "warn" : undefined} />
        <Figure label="Cartão recusado" value={String(t.atrasadas)} note="pagamento atrasado" tone={t.atrasadas ? "warn" : undefined} />
        <Figure label="Vencem em 7 dias" value={String(t.vencemEm7)} note="Pix e liberadas por você" tone={t.vencemEm7 ? "warn" : undefined} />
      </Group>
      <Group title="Uso neste mês">
        <Figure label="Buscas no Google" value={t.buscasMes.toLocaleString("pt-BR")} note="cada uma é cobrada pelo Google" />
        <Figure label="Mensagens com IA" value={t.iaMes.toLocaleString("pt-BR")} />
        <Figure label="Leads salvos" value={t.leads.toLocaleString("pt-BR")} note="total, todas as contas" />
      </Group>
    </div>
  );
}

/* ------------------------------ Conta ------------------------------ */

function PlanBadge({ conta }: { conta: Conta }) {
  const name = planInfo(conta.plano).name;
  const paid = conta.plano !== "gratis";
  return (
    <span
      className={cx(
        "inline-flex rounded-md px-1.5 py-0.5 text-[12px] font-semibold",
        paid ? "bg-blue-tint text-blue-ink" : "bg-paper text-muted ring-1 ring-line",
      )}
    >
      {name}
    </span>
  );
}

function AccountRow({
  conta: c,
  ref_,
  open,
  onToggle,
  onChanged,
}: {
  conta: Conta;
  ref_: string;
  open: boolean;
  onToggle: () => void;
  onChanged: () => void;
}) {
  const attention = needsAttention(c, ref_);
  const panelId = `gerenciar-${c.id}`;
  return (
    <li className="border-b border-line last:border-b-0">
      <div className="grid gap-x-5 gap-y-2 px-4 py-4 sm:px-5 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.3fr)_minmax(0,1fr)_auto] md:items-center">
        <div className="min-w-0">
          <p className="truncate text-[14.5px] font-medium text-ink" title={c.email}>
            {c.email}
          </p>
          <p className="mt-0.5 truncate text-[12.5px] text-muted">
            {c.oferta ? `Vende: ${c.oferta}` : "Ainda não disse o que vende"}
            {!c.confirmada && " · e-mail não confirmado"}
          </p>
        </div>

        <div className="min-w-0 text-[13px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <PlanBadge conta={c} />
            {c.plano !== "gratis" && c.precoCents > 0 && (
              <span className="text-ink-soft">
                {formatPrice(c.precoCents)}/{c.ciclo === "anual" ? "ano" : "mês"}
              </span>
            )}
            {attention && <span className="text-[12px] font-medium text-warn">atenção</span>}
          </div>
          {c.fim && (
            <p className="mt-0.5 text-[12.5px] text-muted">
              {c.status === "cancelada" ? "Termina" : c.status === "atrasada" ? "Atrasada desde" : c.metodo === "cartao" ? "Renova" : "Até"}{" "}
              {day.format(new Date(c.fim))} · {METODO[c.metodo ?? "manual"]}
            </p>
          )}
        </div>

        <p className="text-[12.5px] text-muted">
          <span className="text-ink-soft">
            {c.buscasMes} {c.buscasMes === 1 ? "busca" : "buscas"} · {c.iaMes} IA · {c.leads} leads
          </span>
          <br />
          Criada em {day.format(new Date(c.criadaEm))} · último acesso {since(c.ultimoAcesso, ref_)}
        </p>

        <div className="md:justify-self-end">
          <Button size="sm" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
            {open ? "Fechar" : "Gerenciar"}
          </Button>
        </div>
      </div>
      {open && <ManagePanel id={panelId} conta={c} onChanged={onChanged} />}
    </li>
  );
}

function ManagePanel({ id, conta: c, onChanged }: { id: string; conta: Conta; onChanged: () => void }) {
  const [plano, setPlano] = useState<"essencial" | "pro">(c.plano === "pro" ? "pro" : "essencial");
  const [dias, setDias] = useState("30");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const cardActive = c.metodo === "cartao" && c.status !== "cancelada" && c.plano !== "gratis";

  async function send(body: object, done: string) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/admin/plano", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: c.id, ...body }),
      });
      const res = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(res.erro ?? "Não deu certo. Tente de novo.");
      setMsg({ ok: true, text: done });
      onChanged();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "Não deu certo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id={id} className="border-t border-line bg-paper/50 px-4 py-4 sm:px-5">
      {cardActive ? (
        <p className="text-[13.5px] text-ink-soft">
          Esta conta paga no cartão. Para mudar de plano, reembolsar ou cancelar, use o painel da Stripe: o Radar acompanha sozinho.
        </p>
      ) : (
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-[12.5px] text-muted">
            Plano
            <SelectField value={plano} onChange={(e) => setPlano(e.target.value as "essencial" | "pro")} className="mt-1 w-40 [&_select]:h-10">
              <option value="essencial">Essencial</option>
              <option value="pro">Pro</option>
            </SelectField>
          </label>
          <label className="text-[12.5px] text-muted">
            Por quanto tempo
            <SelectField value={dias} onChange={(e) => setDias(e.target.value)} className="mt-1 w-40 [&_select]:h-10">
              <option value="7">7 dias</option>
              <option value="30">30 dias</option>
              <option value="90">3 meses</option>
              <option value="365">1 ano</option>
            </SelectField>
          </label>
          <Button
            variant="primary"
            disabled={busy}
            onClick={() => send({ acao: "liberar", plano, dias: Number(dias) }, `${planInfo(plano).name} liberado.`)}
          >
            Liberar plano
          </Button>
          {c.plano !== "gratis" && (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                if (window.confirm(`Tirar o plano de ${c.email}? A conta volta para o grátis agora.`)) {
                  void send({ acao: "remover" }, "Plano retirado. A conta voltou para o grátis.");
                }
              }}
              className="text-danger hover:bg-danger/10 hover:text-danger"
            >
              Tirar plano
            </Button>
          )}
        </div>
      )}
      <p className="mt-2 text-[12px] text-muted">
        Liberar não cobra nada: serve para cortesia, teste ou pagamento feito por fora. Se a conta já tem o mesmo plano, os dias são somados.
      </p>
      {msg && (
        <p role="status" className={cx("mt-2 text-[13px] font-medium", msg.ok ? "text-signal" : "text-danger")}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
