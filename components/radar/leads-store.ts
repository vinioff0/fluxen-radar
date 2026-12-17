"use client";

import { useSyncExternalStore } from "react";
import { leadLimitMessage } from "@/lib/plans";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { companySource, getCompany, type LeadContext } from "./company-source";
import { LEGACY_DEMO_IDS, type Company } from "./data";

/**
 * Leads salvos.
 * - Com o Supabase configurado: tabela public.leads (cada usuário só vê os seus, pelas regras RLS).
 *   As alterações aparecem na hora (otimistas) e são desfeitas se o banco recusar.
 * - Sem Supabase: navegador (localStorage), como na versão de demonstração.
 * Leads do Google guardam só o id e o contexto da busca (termos do Google); os dados da empresa
 * são consultados de novo ao exibir.
 */

export type LeadStatus = "A contatar" | "Em conversa" | "Proposta enviada" | "Fechado" | "Sem interesse";

export const LEAD_STATUSES: LeadStatus[] = ["A contatar", "Em conversa", "Proposta enviada", "Fechado", "Sem interesse"];

/** Cópia dos dados essenciais da empresa no momento em que o lead foi salvo. */
export type LeadCompanySnapshot = Pick<
  Company,
  "id" | "source" | "sourceId" | "name" | "segment" | "state" | "cityCode" | "city" | "district" | "address" | "phone" | "hasWebsite"
> & {
  isDemo: boolean;
  capturedAt: string;
};

export type SavedLead = {
  /** id interno estável da empresa ("<fonte>:<id na fonte>") */
  companyId: string;
  /**
   * Cópia dos dados da empresa. Ausente quando a fonte não permite guardar
   * (ex.: Google Places só permite o id) ou em leads antigos sem correspondência.
   */
  company?: LeadCompanySnapshot;
  /** segmento e cidade da busca em que o lead foi salvo (dados nossos), para reconsultar a fonte */
  context?: LeadContext;
  status: LeadStatus;
  note: string;
  savedAt: string;
  /** dia do próximo contato ("2026-12-20"); null: sem lembrete */
  followUpOn?: string | null;
  /** última vez que a pessoa abriu o WhatsApp para este lead */
  lastContactAt?: string | null;
  /** quantas vezes abriu o WhatsApp para este lead */
  contacts?: number;
};

export function snapshotOf(c: Company, capturedAt = new Date().toISOString()): LeadCompanySnapshot {
  return {
    id: c.id,
    source: c.source,
    sourceId: c.sourceId,
    name: c.name,
    segment: c.segment,
    state: c.state,
    cityCode: c.cityCode,
    city: c.city,
    district: c.district,
    address: c.address,
    phone: c.phone,
    hasWebsite: c.hasWebsite,
    isDemo: c.source === "demo",
    capturedAt,
  };
}

/**
 * Leads gravados por versões anteriores: troca ids posicionais ("pr-curitiba-0") pelos
 * ids estáveis, acrescenta a cópia dos dados quando possível e remove duplicados.
 */
function migrate(leads: SavedLead[]): { leads: SavedLead[]; changed: boolean } {
  let changed = false;
  const seen = new Set<string>();
  const out: SavedLead[] = [];
  for (const lead of leads) {
    let next = lead;
    const newId = LEGACY_DEMO_IDS[lead.companyId];
    if (newId) {
      next = { ...next, companyId: newId };
      changed = true;
    }
    if (!next.company && (companySource.capabilities.storeSnapshot || next.companyId.startsWith("demo:"))) {
      const current = getCompany(next.companyId);
      if (current) {
        next = { ...next, company: snapshotOf(current, next.savedAt) };
        changed = true;
      }
    }
    if (seen.has(next.companyId)) {
      changed = true;
      continue;
    }
    seen.add(next.companyId);
    out.push(next);
  }
  return { leads: out, changed };
}

const LOCAL_KEY = "fluxen-radar:demo-leads";
const EMPTY: SavedLead[] = [];

/* ------------------------------ Estado em memória ------------------------------ */

export type LeadsState = {
  status: "idle" | "loading" | "ready" | "error";
  leads: SavedLead[];
  /** última falha ao gravar ou carregar, para a interface avisar */
  error?: string;
  /** true: a falha foi o limite de leads do plano (a interface mostra "Ver planos") */
  limit?: boolean;
};

let state: LeadsState = { status: "idle", leads: EMPTY };
const listeners = new Set<() => void>();
const SERVER_STATE: LeadsState = { status: "idle", leads: EMPTY };

function setState(next: Partial<LeadsState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (state.status === "idle") queueMicrotask(load);
  const onStorage = (e: StorageEvent) => {
    if (!supabaseConfigured && e.key === LOCAL_KEY) setState({ leads: readLocal() });
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Lista de leads (vazia enquanto carrega). */
export function useSavedLeads() {
  return useSyncExternalStore(subscribe, () => state.leads, () => EMPTY);
}

/** Estado completo: carregando, pronto ou com erro. */
export function useLeadsState() {
  return useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
}

export function retryLeads() {
  setState({ status: "idle", error: undefined });
  load();
}

/* ------------------------------ Navegador (sem Supabase) ------------------------------ */

function readLocal(): SavedLead[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    const parsed = raw ? (JSON.parse(raw) as SavedLead[]) : EMPTY;
    const { leads, changed } = migrate(Array.isArray(parsed) ? parsed : EMPTY);
    if (changed) window.localStorage.setItem(LOCAL_KEY, JSON.stringify(leads));
    return leads.length ? leads : EMPTY;
  } catch {
    return EMPTY;
  }
}

function writeLocal(leads: SavedLead[]) {
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(leads));
  } catch {
    /* armazenamento indisponível: mantém só em memória */
  }
}

/* ------------------------------ Supabase ------------------------------ */

type LeadRow = {
  company_id: string;
  context: LeadContext | null;
  company: LeadCompanySnapshot | null;
  status: LeadStatus;
  note: string;
  saved_at: string;
  follow_up_on?: string | null;
  last_contact_at?: string | null;
  contact_count?: number;
};

const BASE_COLUMNS: string = "company_id, context, company, status, note, saved_at";
const FOLLOW_COLUMNS: string = `${BASE_COLUMNS}, follow_up_on, last_contact_at, contact_count`;
/** false enquanto o supabase/06-acompanhamento.sql não foi rodado: os lembretes ficam só nesta sessão. */
let followUpColumns = true;

function fromRow(r: LeadRow): SavedLead {
  return {
    companyId: r.company_id,
    context: r.context ?? undefined,
    company: r.company ?? undefined,
    status: r.status,
    note: r.note,
    savedAt: r.saved_at,
    followUpOn: r.follow_up_on ?? null,
    lastContactAt: r.last_contact_at ?? null,
    contacts: r.contact_count ?? 0,
  };
}

function toRow(l: SavedLead) {
  return {
    company_id: l.companyId,
    context: l.context ?? null,
    company: l.company ?? null,
    status: l.status,
    note: l.note,
    saved_at: l.savedAt,
    ...(followUpColumns
      ? { follow_up_on: l.followUpOn ?? null, last_contact_at: l.lastContactAt ?? null, contact_count: l.contacts ?? 0 }
      : {}),
  };
}

/** Campos do lead → colunas do banco (só as que existem). */
function patchRow(patch: Partial<SavedLead>) {
  const row: Record<string, unknown> = {};
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.note !== undefined) row.note = patch.note;
  if (followUpColumns) {
    if (patch.followUpOn !== undefined) row.follow_up_on = patch.followUpOn;
    if (patch.lastContactAt !== undefined) row.last_contact_at = patch.lastContactAt;
    if (patch.contacts !== undefined) row.contact_count = patch.contacts;
  }
  return row;
}

async function load() {
  if (state.status === "loading" || state.status === "ready") return;
  if (!supabaseConfigured) {
    setState({ status: "ready", leads: readLocal() });
    return;
  }
  setState({ status: "loading", error: undefined });
  let { data, error } = await supabase().from("leads").select(FOLLOW_COLUMNS).order("saved_at", { ascending: false });
  if (error?.code === "42703") {
    console.warn("[leads] rode supabase/06-acompanhamento.sql para guardar os lembretes de contato.");
    followUpColumns = false;
    ({ data, error } = await supabase().from("leads").select(BASE_COLUMNS).order("saved_at", { ascending: false }));
  }
  if (error) {
    console.error("[leads] falha ao carregar:", error.message);
    setState({ status: "error", error: "Não foi possível carregar seus leads." });
    return;
  }
  setState({ status: "ready", leads: (data as unknown as LeadRow[]).map(fromRow) });
  await importLocalLeads();
}

/**
 * Leads salvos no navegador antes do login: envia para a conta uma única vez e limpa o navegador.
 * Os que já existem na conta são mantidos como estão.
 */
async function importLocalLeads() {
  const local = readLocal();
  if (local.length === 0) return;
  const known = new Set(state.leads.map((l) => l.companyId));
  const fresh = local.filter((l) => !known.has(l.companyId));
  if (fresh.length) {
    const { data, error } = await supabase()
      .from("leads")
      .upsert(fresh.map(toRow), { onConflict: "user_id,company_id", ignoreDuplicates: true })
      .select(followUpColumns ? FOLLOW_COLUMNS : BASE_COLUMNS);
    if (error) {
      console.error("[leads] falha ao importar do navegador:", error.message);
      return;
    }
    const added = (data as unknown as LeadRow[]).map(fromRow);
    setState({ leads: [...state.leads, ...added].sort((a, b) => b.savedAt.localeCompare(a.savedAt)) });
  }
  try {
    window.localStorage.removeItem(LOCAL_KEY);
  } catch {
    /* sem acesso ao armazenamento: tenta de novo na próxima visita */
  }
}

/** Aplica a mudança na tela na hora; se o banco recusar, volta ao estado anterior e avisa. */
async function commit(next: SavedLead[], remote: () => PromiseLike<{ error: { message: string } | null }>) {
  const before = state.leads;
  setState({ leads: next, error: undefined, limit: undefined });
  if (!supabaseConfigured) return writeLocal(next);
  const { error } = await remote();
  if (error) {
    // O banco recusa o lead além do limite do plano (gatilho em supabase/03-planos.sql).
    if (error.message.includes("limite_leads")) {
      const max = Number(error.message.match(/até (\d+)/)?.[1]) || null;
      setState({ leads: before, error: leadLimitMessage(max), limit: true });
      return;
    }
    console.error("[leads] falha ao gravar:", error.message);
    setState({ leads: before, error: "Não foi possível salvar a alteração. Confira sua conexão e tente de novo." });
  }
}

/** Esconde o aviso de erro/limite. */
export function dismissLeadsError() {
  setState({ error: undefined, limit: undefined });
}

/* ------------------------------ Ações ------------------------------ */

export function saveLead(
  company: Company,
  note = "",
  status: LeadStatus = "A contatar",
  extra: Partial<Pick<SavedLead, "followUpOn" | "lastContactAt" | "contacts">> = {},
) {
  if (state.leads.some((l) => l.companyId === company.id)) return;
  const savedAt = new Date().toISOString();
  const lead: SavedLead = {
    companyId: company.id,
    context: { segment: company.segment, uf: company.state, cityCode: company.cityCode, city: company.city },
    status,
    note,
    savedAt,
    followUpOn: null,
    lastContactAt: null,
    contacts: 0,
    ...extra,
  };
  if (company.source === "demo" || companySource.capabilities.storeSnapshot) lead.company = snapshotOf(company, savedAt);
  return commit([lead, ...state.leads], () => supabase().from("leads").insert(toRow(lead)));
}

export function removeLead(companyId: string) {
  clearTimeout(noteTimers.get(companyId));
  noteTimers.delete(companyId);
  return commit(
    state.leads.filter((l) => l.companyId !== companyId),
    () => supabase().from("leads").delete().eq("company_id", companyId),
  );
}

/** Anotações são gravadas 700 ms depois da última tecla, para não mandar uma requisição por letra. */
const noteTimers = new Map<string, ReturnType<typeof setTimeout>>();

type LeadPatch = Partial<Pick<SavedLead, "status" | "note" | "followUpOn" | "lastContactAt" | "contacts">>;

export function updateLead(companyId: string, patch: LeadPatch) {
  // Fechado ou sem interesse: não há mais retorno a fazer.
  if (patch.status === "Fechado" || patch.status === "Sem interesse") patch = { ...patch, followUpOn: null };
  const next = state.leads.map((l) => (l.companyId === companyId ? { ...l, ...patch } : l));
  const row = patchRow(patch);
  if (supabaseConfigured && Object.keys(row).length === 0) {
    setState({ leads: next });
    return;
  }
  const send = () => supabase().from("leads").update(row).eq("company_id", companyId);

  if (patch.note !== undefined && patch.status === undefined && supabaseConfigured) {
    setState({ leads: next });
    clearTimeout(noteTimers.get(companyId));
    noteTimers.set(
      companyId,
      setTimeout(async () => {
        noteTimers.delete(companyId);
        const { error } = await send();
        if (error) {
          console.error("[leads] falha ao gravar anotação:", error.message);
          setState({ error: "A anotação não foi salva. Confira sua conexão e edite de novo." });
        }
      }, 700),
    );
    return;
  }
  return commit(next, send);
}

export function toggleLead(company: Company) {
  if (state.leads.some((l) => l.companyId === company.id)) removeLead(company.id);
  else saveLead(company);
}

/* ------------------------------ Acompanhamento ------------------------------ */

/** Data local "AAAA-MM-DD" daqui a `days` dias. */
export function dayFromToday(days = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Dias até o retorno (negativo: atrasado). */
export function daysUntil(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const [ty, tm, td] = dayFromToday().split("-").map(Number);
  return Math.round((target - new Date(ty, tm - 1, td).getTime()) / 86_400_000);
}

/** Próximo retorno depois de um contato: 3 dias, depois 4, depois 7. */
function nextFollowUp(contacts: number) {
  return dayFromToday(contacts <= 1 ? 3 : contacts === 2 ? 4 : 7);
}

export const FINAL_STATUSES: LeadStatus[] = ["Fechado", "Sem interesse"];

/** Leads com retorno para hoje ou atrasado (sem os fechados e sem interesse), do mais atrasado ao de hoje. */
export function dueLeads(leads: SavedLead[]) {
  // Lista vazia (inclusive na pré-renderização do servidor): nem lê o relógio.
  if (!leads.some((l) => l.followUpOn)) return [];
  const today = dayFromToday();
  return leads
    .filter((l) => l.followUpOn && l.followUpOn <= today && !FINAL_STATUSES.includes(l.status))
    .sort((a, b) => a.followUpOn!.localeCompare(b.followUpOn!));
}

/**
 * A pessoa abriu o WhatsApp para este lead: registra o contato e marca o próximo retorno.
 * Se ainda não era lead, salva como "Em conversa".
 */
export function registerContact(company: Company | LeadCompanySnapshot, note?: string) {
  const lead = state.leads.find((l) => l.companyId === company.id);
  const now = new Date().toISOString();
  if (!lead) {
    // Só empresas vindas do Radar (Company completa) chegam aqui sem ser lead.
    return saveLead(company as Company, note ?? "", "Em conversa", { followUpOn: nextFollowUp(1), lastContactAt: now, contacts: 1 });
  }
  const contacts = (lead.contacts ?? 0) + 1;
  return updateLead(company.id, {
    lastContactAt: now,
    contacts,
    followUpOn: FINAL_STATUSES.includes(lead.status) ? null : nextFollowUp(contacts),
    ...(lead.status === "A contatar" ? { status: "Em conversa" as const } : {}),
    ...(note !== undefined ? { note } : {}),
  });
}

/** Marca (ou tira, com null) o dia do próximo contato. */
export function setFollowUp(companyId: string, day: string | null) {
  return updateLead(companyId, { followUpOn: day });
}
