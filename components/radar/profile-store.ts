"use client";

import { useSyncExternalStore } from "react";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";

/**
 * Perfil do usuário (tabela public.profiles): o que ele vende, como assina as mensagens
 * e a cidade inicial do Radar (primeiro acesso). Sem Supabase, fica só no navegador.
 * Textos são gravados 700 ms depois da última tecla.
 */

export type Profile = {
  offer: string;
  sellerName: string;
  homeUf: string;
  homeCityCode: string;
  homeCity: string;
  /** null: ainda não passou pelo primeiro acesso */
  onboardedAt: string | null;
};
type State = { status: "idle" | "loading" | "ready"; profile: Profile };

const LOCAL_KEY = "fluxen-radar:perfil";
const EMPTY: Profile = { offer: "", sellerName: "", homeUf: "", homeCityCode: "", homeCity: "", onboardedAt: null };
const SERVER_STATE: State = { status: "idle", profile: EMPTY };

let state: State = { status: "idle", profile: EMPTY };
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
/** false quando o banco ainda não tem as colunas do primeiro acesso (03-planos.sql não rodou) */
let hasHomeColumns = true;

function setState(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

type Row = {
  offer: string | null;
  seller_name: string | null;
  home_uf?: string | null;
  home_city_code?: string | null;
  home_city?: string | null;
  onboarded_at?: string | null;
};

function fromRow(r: Row | null): Profile {
  if (!r) return EMPTY;
  return {
    offer: r.offer ?? "",
    sellerName: r.seller_name ?? "",
    homeUf: r.home_uf ?? "",
    homeCityCode: r.home_city_code ?? "",
    homeCity: r.home_city ?? "",
    onboardedAt: r.onboarded_at ?? null,
  };
}

async function load() {
  if (state.status !== "idle") return;
  setState({ status: "loading" });
  if (!supabaseConfigured) {
    try {
      const saved = JSON.parse(window.localStorage.getItem(LOCAL_KEY) ?? "null") as Partial<Profile> | null;
      setState({ status: "ready", profile: { ...EMPTY, ...saved } });
    } catch {
      setState({ status: "ready" });
    }
    return;
  }
  const db = () => supabase().from("profiles");
  let { data, error } = await db().select("offer, seller_name, home_uf, home_city_code, home_city, onboarded_at").maybeSingle<Row>();
  if (error?.code === "42703") {
    // Colunas novas ainda não existem: segue com o perfil antigo e sem o primeiro acesso.
    console.warn("[perfil] rode supabase/03-planos.sql para ativar o primeiro acesso.");
    hasHomeColumns = false;
    ({ data, error } = await db().select("offer, seller_name").maybeSingle<Row>());
    if (data || !error) data = { ...(data ?? { offer: "", seller_name: "" }), onboarded_at: "legado" };
  }
  if (error) console.error("[perfil] falha ao carregar:", error.message);
  setState({ status: "ready", profile: fromRow(data) });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (state.status === "idle") queueMicrotask(load);
  return () => {
    listeners.delete(listener);
  };
}

export function useProfile() {
  return useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
}

async function persist(profile: Profile) {
  if (!supabaseConfigured) {
    try {
      window.localStorage.setItem(LOCAL_KEY, JSON.stringify(profile));
    } catch {
      /* sem armazenamento: fica só nesta sessão */
    }
    return;
  }
  const row: Record<string, string | null> = { offer: profile.offer, seller_name: profile.sellerName };
  if (hasHomeColumns) {
    row.home_uf = profile.homeUf || null;
    row.home_city_code = profile.homeCityCode || null;
    row.home_city = profile.homeCity || null;
    row.onboarded_at = profile.onboardedAt;
  }
  const { error } = await supabase().from("profiles").upsert(row, { onConflict: "user_id" });
  if (error) console.error("[perfil] falha ao salvar:", error.message);
}

export function saveProfile(patch: Partial<Profile>) {
  const profile = { ...state.profile, ...patch };
  setState({ profile });
  clearTimeout(timer);
  timer = setTimeout(() => void persist(profile), 700);
}

/** Grava na hora (fim do primeiro acesso). */
export function saveProfileNow(patch: Partial<Profile>) {
  const profile = { ...state.profile, ...patch };
  setState({ profile });
  clearTimeout(timer);
  return persist(profile);
}
