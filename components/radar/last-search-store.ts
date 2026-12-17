"use client";

import { useSyncExternalStore } from "react";
import type { Segment } from "./data";

/**
 * Resumo da última busca feita no Radar, para a página Planos mostrar a oportunidade real da pessoa
 * ("69 barbearias em Palhoça ainda estão sem site").
 * Fica só na memória da aba (some ao recarregar) e guarda apenas contagens: nenhum dado do Google
 * é gravado no navegador nem no banco.
 */
export type LastSearch = { segment: Segment; city: string; uf: string; total: number; withoutSite: number };

let last: LastSearch | null = null;
const listeners = new Set<() => void>();

export function setLastSearch(next: LastSearch) {
  if (
    last &&
    last.segment === next.segment &&
    last.city === next.city &&
    last.total === next.total &&
    last.withoutSite === next.withoutSite
  )
    return;
  last = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useLastSearch() {
  return useSyncExternalStore(subscribe, () => last, () => null);
}

/* ------------- Quanto a pessoa cobra por cliente (dado dela, fica no navegador) ------------- */

const TICKET_KEY = "fluxen.ticket";
const ticketListeners = new Set<() => void>();

function readTicket() {
  try {
    const v = Number(window.localStorage.getItem(TICKET_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function setTicket(value: number | null) {
  try {
    if (value && value > 0) window.localStorage.setItem(TICKET_KEY, String(Math.round(value)));
    else window.localStorage.removeItem(TICKET_KEY);
  } catch {
    /* sem armazenamento: vale só agora */
  }
  ticketListeners.forEach((l) => l());
}

export function useTicket() {
  return useSyncExternalStore(
    (l) => {
      ticketListeners.add(l);
      return () => {
        ticketListeners.delete(l);
      };
    },
    readTicket,
    () => null,
  );
}
