import { cacheLife } from "next/cache";
import type { Estado, Municipio } from "./localidades";

/** Acesso ao IBGE no servidor. Respostas com sucesso ficam em cache; falhas não são guardadas. */

const IBGE = "https://servicodados.ibge.gov.br/api/v1/localidades";
const TIMEOUT_MS = 8000;

const collator = new Intl.Collator("pt-BR", { sensitivity: "base" });

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`IBGE respondeu ${res.status}`);
  return (await res.json()) as T;
}

type IbgeEstado = { id: number; sigla: string; nome: string; regiao?: { nome?: string } };
type IbgeMunicipio = { id: number; nome: string };

export async function fetchEstados(): Promise<Estado[]> {
  "use cache";
  cacheLife("days");
  const data = await getJson<IbgeEstado[]>(`${IBGE}/estados?orderBy=nome`);
  if (!Array.isArray(data) || data.length === 0) throw new Error("IBGE devolveu lista de estados vazia");
  return data
    .map((e) => ({ id: e.id, sigla: e.sigla, nome: e.nome, regiao: e.regiao?.nome ?? "" }))
    .sort((a, b) => collator.compare(a.nome, b.nome));
}

export async function fetchMunicipios(uf: string): Promise<Municipio[]> {
  "use cache";
  cacheLife("days");
  const data = await getJson<IbgeMunicipio[]>(`${IBGE}/estados/${uf}/municipios?orderBy=nome`);
  if (!Array.isArray(data) || data.length === 0) throw new Error(`IBGE devolveu lista vazia para ${uf}`);
  return data.map((m) => ({ id: m.id, nome: m.nome })).sort((a, b) => collator.compare(a.nome, b.nome));
}

export type Bounds = { south: number; west: number; north: number; east: number };

type GeoJson = { features?: { geometry?: { coordinates?: unknown } }[] };

/**
 * Retângulo que envolve o município (malha do IBGE, qualidade mínima: só o contorno).
 * Enviado ao Google como `locationRestriction`, para a busca não trazer empresas de outras cidades.
 */
export async function fetchMunicipioBounds(cityCode: string): Promise<Bounds> {
  "use cache";
  cacheLife("weeks");
  const data = await getJson<GeoJson>(
    `https://servicodados.ibge.gov.br/api/v3/malhas/municipios/${cityCode}?formato=application/vnd.geo+json&qualidade=minima`,
  );
  const b = { south: 90, west: 180, north: -90, east: -180 };
  // Percorre Polygon e MultiPolygon: qualquer par [longitude, latitude].
  const walk = (node: unknown) => {
    if (!Array.isArray(node)) return;
    if (node.length >= 2 && typeof node[0] === "number" && typeof node[1] === "number") {
      const [lng, lat] = node as number[];
      b.west = Math.min(b.west, lng);
      b.east = Math.max(b.east, lng);
      b.south = Math.min(b.south, lat);
      b.north = Math.max(b.north, lat);
      return;
    }
    node.forEach(walk);
  };
  data.features?.forEach((f) => walk(f.geometry?.coordinates));
  if (b.south > b.north || b.west > b.east) throw new Error(`IBGE sem malha para ${cityCode}`);
  return b;
}
