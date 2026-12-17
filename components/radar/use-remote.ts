"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Carrega um recurso assíncrono identificado por uma chave, com cache em memória por chave.
 * - Uma chave já carregada volta na hora, sem nova requisição (ex.: voltar para um estado já visto).
 * - Requisições iguais em andamento são compartilhadas.
 * - Falhas não ficam em cache: `retry()` tenta de novo.
 * - key === null → nada a carregar (status "idle").
 */

export type RemoteState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; message: string; error: unknown };

type Store = { resolved: Map<string, unknown>; pending: Map<string, Promise<unknown>> };
const stores = new Map<string, Store>();

function storeFor(namespace: string): Store {
  let s = stores.get(namespace);
  if (!s) {
    s = { resolved: new Map(), pending: new Map() };
    stores.set(namespace, s);
  }
  return s;
}

function load<T>(namespace: string, key: string, loader: (key: string) => Promise<T>): Promise<T> {
  const store = storeFor(namespace);
  let p = store.pending.get(key) as Promise<T> | undefined;
  if (!p) {
    p = loader(key).then(
      (data) => {
        store.resolved.set(key, data);
        store.pending.delete(key);
        return data;
      },
      (err: unknown) => {
        store.pending.delete(key);
        throw err;
      },
    );
    store.pending.set(key, p);
  }
  return p;
}

export function useRemote<T>(namespace: string, key: string | null, loader: (key: string) => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ token: string; state: RemoteState<T> } | null>(null);
  const token = key === null ? null : `${key}#${attempt}`;
  const cached = key === null ? undefined : (storeFor(namespace).resolved.get(key) as T | undefined);

  useEffect(() => {
    if (key === null || token === null || cached !== undefined) return;
    let alive = true;
    load(namespace, key, loader).then(
      (data) => alive && setResult({ token, state: { status: "ready", data } }),
      (err: unknown) =>
        alive &&
        setResult({ token, state: { status: "error", message: err instanceof Error ? err.message : "Falha ao carregar", error: err } }),
    );
    return () => {
      alive = false;
    };
    // `loader` deve ser estável (função de módulo); não entra nas dependências.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [namespace, key, token, cached]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  let state: RemoteState<T>;
  if (key === null) state = { status: "idle" };
  else if (cached !== undefined) state = { status: "ready", data: cached };
  else if (result?.token === token) state = result.state;
  else state = { status: "loading" };

  return { ...state, retry } as RemoteState<T> & { retry: () => void };
}

/** Busca JSON e transforma respostas de erro em exceção com mensagem legível. */
export async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { erro?: string } | null;
    throw new Error(body?.erro ?? `Erro ${res.status}`);
  }
  return (await res.json()) as T;
}
