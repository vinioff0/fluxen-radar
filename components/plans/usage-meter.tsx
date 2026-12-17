"use client";

import Link from "next/link";
import { aiAllowance } from "@/lib/plans";
import { useSavedLeads } from "@/components/radar/leads-store";
import { useUsage } from "@/components/radar/usage-store";

/** Linha do medidor: rótulo, "3 de 5" e barra fina. */
function Bar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const share = limit > 0 ? Math.min(1, used / limit) : 1;
  const full = used >= limit;
  return (
    <div>
      <p className="flex items-baseline justify-between gap-2 text-[12px]">
        <span className="text-haze">{label}</span>
        <span className={`tabular-nums ${full ? "font-semibold text-white" : "text-haze"}`}>
          {Math.min(used, limit)} de {limit}
        </span>
      </p>
      <div
        className="mt-1 h-1 overflow-hidden rounded-full bg-white/10"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(used, limit)}
        aria-valuetext={`${Math.min(used, limit)} de ${limit}`}
      >
        <div
          className={`meter-fill h-full rounded-full ${full ? "bg-[#ffb86b]" : "bg-blue-bright"}`}
          style={{ transform: `scaleX(${share})` }}
        />
      </div>
    </div>
  );
}

/**
 * Medidor de uso da barra lateral: plano em vigor, buscas e IA do mês (e leads no grátis).
 * Atualiza sozinho depois de cada busca e mensagem (refreshUsage) e a cada lead salvo.
 */
export function UsageMeter({ onNavigate }: { onNavigate?: () => void }) {
  const usage = useUsage();
  const leads = useSavedLeads();

  if (usage.status === "off") {
    return <p className="px-1.5 text-[11.5px] leading-relaxed text-haze">Modo de desenvolvimento: sem plano nem limites.</p>;
  }
  if (usage.status !== "ready") {
    return (
      <div className="space-y-2 px-1.5" aria-busy={usage.status !== "error"}>
        {usage.status === "error" ? (
          <p className="text-[11.5px] leading-relaxed text-haze">Não foi possível carregar seu plano.</p>
        ) : (
          <>
            <span className="block h-3 w-20 animate-pulse rounded bg-white/10" />
            <span className="block h-1 animate-pulse rounded bg-white/10" />
            <span className="block h-1 animate-pulse rounded bg-white/10" />
          </>
        )}
        <Link href="/planos" onClick={onNavigate} className="inline-block text-[12px] font-medium text-blue-bright hover:text-white">
          Ver planos
        </Link>
      </div>
    );
  }

  const u = usage.usage;
  const ai = aiAllowance(u);
  return (
    <section aria-label="Uso do plano" className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[13px] font-semibold text-white">
          Plano {u.planName}
          {u.status === "cancelada" && <span className="ml-1.5 text-[11px] font-normal text-haze">até o fim do período</span>}
          {u.status === "atrasada" && <span className="ml-1.5 text-[11px] font-normal text-[#ffb86b]">pagamento pendente</span>}
        </p>
        <Link href="/planos" onClick={onNavigate} className="text-[12px] font-medium text-blue-bright transition-colors hover:text-white">
          Ver planos
        </Link>
      </div>
      <div className="mt-2.5 space-y-2">
        <Bar label="Buscas no mês" used={u.searchesUsed} limit={u.searchesPerMonth} />
        <Bar label={ai.period === "total" ? "IA (teste)" : "IA no mês"} used={ai.used} limit={ai.limit} />
        {u.maxLeads !== null && <Bar label="Leads" used={leads.length} limit={u.maxLeads} />}
      </div>
    </section>
  );
}
