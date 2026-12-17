"use client";

import { companySource, getCompany } from "./company-source";
import type { Company, Segment } from "./data";
import type { SavedLead } from "./leads-store";
import { useRemote } from "./use-remote";

/** chave "id|segmento|UF|código IBGE|cidade" → dados atuais na fonte (null: não existe mais) */
function loadLeadCompany(key: string): Promise<Company | null> {
  const [id, segment, uf, cityCode, city] = key.split("|");
  return companySource.fetchById!(id, { segment: segment as Segment, uf, cityCode, city }).then((c) => c ?? null);
}

/**
 * Dados da empresa do lead: os da sessão; senão a cópia guardada (demonstração);
 * senão consulta a fonte pelo id (Google: só o id pode ser guardado).
 */
export function useLeadCompany(lead: SavedLead) {
  const current = getCompany(lead.companyId);
  const local = current ?? lead.company;
  const ctx = lead.context;
  const key =
    !local && ctx && companySource.fetchById
      ? [lead.companyId, ctx.segment, ctx.uf, ctx.cityCode, ctx.city].join("|")
      : null;
  const remote = useRemote("lead-empresa", key, loadLeadCompany);
  if (local) return { status: "ready" as const, company: local, fromSnapshot: !current && !!lead.company, retry: remote.retry };
  if (!key) return { status: "missing" as const, retry: remote.retry };
  if (remote.status === "ready")
    return remote.data
      ? { status: "ready" as const, company: remote.data, fromSnapshot: false, retry: remote.retry }
      : { status: "missing" as const, retry: remote.retry };
  if (remote.status === "error") return { status: "error" as const, message: remote.message, retry: remote.retry };
  return { status: "loading" as const, retry: remote.retry };
}
