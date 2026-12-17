"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_OFFER, isOfferKind, type OfferKind } from "@/lib/offers";

/**
 * O tipo de serviço que a pessoa vende (Sites, Design, Tráfego…), que decide o que conta como
 * oportunidade no Radar. Fica guardado neste navegador.
 */

const KEY = "fluxen-radar:tipo-de-oferta";
let value: OfferKind = DEFAULT_OFFER;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded) return;
  loaded = true;
  try {
    const saved = window.localStorage.getItem(KEY);
    if (isOfferKind(saved) && saved !== value) {
      value = saved;
      listeners.forEach((l) => l());
    }
  } catch {
    /* sem armazenamento: fica o padrão */
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  queueMicrotask(load);
  return () => {
    listeners.delete(listener);
  };
}

export function useOfferKind() {
  return useSyncExternalStore(subscribe, () => value, () => DEFAULT_OFFER);
}

export function setOfferKind(next: OfferKind) {
  value = next;
  loaded = true;
  try {
    window.localStorage.setItem(KEY, next);
  } catch {
    /* sem armazenamento: vale só nesta página */
  }
  listeners.forEach((l) => l());
}

/** Valor atual, fora de componentes (ex.: ao pedir a mensagem com IA). */
export function getOfferKind(): OfferKind {
  load();
  return value;
}
