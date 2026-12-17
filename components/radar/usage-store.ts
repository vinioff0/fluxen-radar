"use client";

import { useSyncExternalStore } from "react";
import { readUsage, type Usage } from "@/lib/plans";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";

/**
 * Plano e uso do mês, para o medidor da barra lateral e a página /planos.
 * Só exibe: quem confere os limites de verdade é o servidor (rotas /api) e o banco (leads).
 * Chame refreshUsage() depois de cada busca, mensagem gerada ou lead salvo.
 */

type State =
  | { status: "idle" | "loading" }
  /** sem Supabase no .env.local: modo de desenvolvimento, sem plano */
  | { status: "off" }
  | { status: "ready"; usage: Usage }
  | { status: "error" };

let state: State = { status: "idle" };
const SERVER_STATE: State = { status: "idle" };
const listeners = new Set<() => void>();
let inflight: Promise<void> | null = null;

function setState(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

function load(): Promise<void> {
  if (!supabaseConfigured) {
    setState({ status: "off" });
    return Promise.resolve();
  }
  inflight ??= readUsage(supabase())
    .then((usage) => setState({ status: "ready", usage }))
    .catch((err: unknown) => {
      console.error("[uso] falha ao carregar:", err instanceof Error ? err.message : err);
      // mantém o último valor conhecido, se houver
      if (state.status !== "ready") setState({ status: "error" });
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (state.status === "idle") {
    setState({ status: "loading" });
    queueMicrotask(load);
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useUsage() {
  return useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
}

/** Recarrega o uso (depois de uma busca, mensagem ou lead). */
export function refreshUsage() {
  if (state.status === "idle") return;
  void load();
}
