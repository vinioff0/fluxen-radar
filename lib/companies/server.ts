import { fetchMunicipioBounds, fetchMunicipios, type Bounds } from "@/lib/ibge";
import { isUf } from "@/lib/localidades";
import { SEGMENTS, type Segment } from "@/components/radar/data";
import {
  GooglePlacesNotConfiguredError,
  GooglePlacesRequestError,
  type CityContext,
} from "./google-places";

/**
 * Apoio às rotas /api/empresas (só servidor).
 * A chave do Google vem de GOOGLE_PLACES_API_KEY no .env.local e nunca vai para o navegador.
 */

export function googleApiKey() {
  return process.env.GOOGLE_PLACES_API_KEY;
}

export class BadRequest extends Error {}

export function parseSegment(value: string | null): Segment {
  const s = SEGMENTS.find((x) => x === value);
  if (!s) throw new BadRequest("Segmento inválido.");
  return s;
}

/**
 * Confere UF e código IBGE e devolve o nome oficial do município.
 * O nome vem do IBGE (em cache), nunca do navegador, para a busca não ser montada com texto arbitrário.
 */
export async function resolveCity(ufRaw: string | null, cityCodeRaw: string | null): Promise<CityContext> {
  const uf = (ufRaw ?? "").toUpperCase();
  const cityCode = cityCodeRaw ?? "";
  if (!isUf(uf)) throw new BadRequest("UF inválida.");
  if (!/^\d{7}$/.test(cityCode)) throw new BadRequest("Código de município inválido.");
  const municipios = await fetchMunicipios(uf);
  const city = municipios.find((m) => String(m.id) === cityCode);
  if (!city) throw new BadRequest("Município não pertence a esta UF.");
  return { uf, cityCode, cityName: city.nome };
}

/** Retângulo do município; se o IBGE falhar, a busca segue sem limite (o Google usa só o nome da cidade). */
export async function cityBounds(cityCode: string): Promise<Bounds | undefined> {
  try {
    return await fetchMunicipioBounds(cityCode);
  } catch (err) {
    console.warn("[api/empresas] sem limite do município:", err instanceof Error ? err.message : err);
    return undefined;
  }
}

/** Converte erros em respostas JSON com mensagem para a interface (campo `erro`, como as outras rotas). */
export function errorResponse(err: unknown) {
  if (err instanceof BadRequest) return Response.json({ erro: err.message }, { status: 400 });
  if (err instanceof GooglePlacesNotConfiguredError) {
    return Response.json(
      { erro: "A busca de empresas não está configurada: falta GOOGLE_PLACES_API_KEY no .env.local." },
      { status: 503 },
    );
  }
  if (err instanceof GooglePlacesRequestError) {
    const msg =
      err.status === 403
        ? "O Google recusou a chave. Confira se a Places API (New) está ativada e se a chave permite essa API."
        : err.status === 429
          ? "Limite de buscas do Google atingido por agora. Tente de novo mais tarde."
          : "O Google não respondeu à busca. Tente de novo.";
    console.error("[api/empresas]", err.message);
    return Response.json({ erro: msg }, { status: 502 });
  }
  console.error("[api/empresas]", err);
  return Response.json({ erro: "Não foi possível buscar empresas agora." }, { status: 500 });
}
