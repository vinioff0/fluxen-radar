"use client";

import type { EstadosResponse, MunicipiosResponse } from "@/lib/localidades";
import { fetchJson, useRemote } from "./use-remote";

const loadEstados = () => fetchJson<EstadosResponse>("/api/localidades/estados");
const loadMunicipios = (uf: string) =>
  fetchJson<MunicipiosResponse>(`/api/localidades/estados/${encodeURIComponent(uf)}/municipios`);

/** Lista das 27 UFs. Carregada uma vez por sessão. */
export function useEstados() {
  return useRemote("estados", "todos", loadEstados);
}

/** Municípios de UMA UF. Só carrega quando há UF escolhida; cada UF é buscada uma vez. */
export function useMunicipios(uf: string | null) {
  return useRemote("municipios", uf || null, loadMunicipios);
}
