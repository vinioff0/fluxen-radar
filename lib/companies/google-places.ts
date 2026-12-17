/**
 * Adaptador Google Places (Text Search New) — PROVA DE CONCEITO, ainda NÃO ligado à interface.
 *
 * Este módulo não lê variáveis de ambiente nem faz chamadas sozinho: a chave e a função de
 * requisição (`fetchImpl`) são passadas por quem o usar, que deve ser código de servidor
 * (uma rota em app/api). Nunca importe este arquivo em componentes de cliente.
 *
 * Regras dos termos do Google Maps Platform refletidas aqui (ver relatório da verificação):
 * - 3.2.3(a)/(b): não guardar conteúdo do Google; só o place_id pode ser armazenado sem prazo.
 *   Por isso `GOOGLE_PLACES_CAPABILITIES.storeSnapshot = false`.
 * - 3.2.3(g): não alterar a integridade dos resultados. O adaptador NÃO descarta nem reordena;
 *   apenas sinaliza resultados que parecem fora da cidade ou fechados.
 * - 3.2.3(c)(iv): não usar lat/lng do Places em análise "ponto dentro de polígono". A
 *   conferência de cidade usa só o endereço (addressComponents), nunca as coordenadas.
 * - 3.2.3(e): conteúdo do Places não pode ser exibido em mapa que não seja do Google.
 */

import type { Company, Segment } from "../../components/radar/data";

export const TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText";

/**
 * Campos pedidos. Telefone, site, horário, nota e número de avaliações ficam na faixa Enterprise
 * (Text Search Enterprise). Não pedir campos "Atmosphere" (textos das avaliações, etc.), que custam mais.
 */
export const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.addressComponents",
  "places.location",
  "places.primaryType",
  "places.businessStatus",
  "places.googleMapsUri",
  "places.nationalPhoneNumber",
  "places.websiteUri",
  "places.rating",
  "places.userRatingCount",
  "places.regularOpeningHours.weekdayDescriptions",
  "nextPageToken",
].join(",");

export const GOOGLE_PLACES_CAPABILITIES = {
  /** os termos não permitem guardar nome, endereço, telefone etc.; só o place_id */
  storeSnapshot: false,
  /** dados do Places só podem aparecer sem mapa ou em mapa do Google */
  map: "google-ou-nenhum" as const,
  /** atribuição obrigatória ao exibir os dados fora de um mapa do Google */
  attribution: "Google Maps",
};

/** Segmento do Radar → termo da busca e tipo do Google (Table A). Um tipo por busca de texto. */
export const SEGMENT_QUERY: Record<Segment, { term: string; includedType: string }> = {
  Restaurantes: { term: "restaurantes", includedType: "restaurant" },
  Cafeterias: { term: "cafeterias", includedType: "cafe" },
  Clínicas: { term: "clínicas", includedType: "medical_clinic" },
  Academias: { term: "academias", includedType: "gym" },
  "Salões de beleza": { term: "salões de beleza", includedType: "beauty_salon" },
  "Pet shops": { term: "pet shops", includedType: "pet_store" },
  Oficinas: { term: "oficinas mecânicas", includedType: "car_repair" },
  Contabilidade: { term: "escritórios de contabilidade", includedType: "accounting" },
};

export type CityContext = {
  uf: string;
  /** código IBGE do município */
  cityCode: string;
  cityName: string;
};

export type TextSearchParams = CityContext & {
  segment: Segment;
  /** retângulo do município (ex.: da API de malhas do IBGE) — dado nosso, enviado ao Google */
  bounds?: { south: number; west: number; north: number; east: number };
  pageToken?: string;
};

export type TextSearchRequest = {
  url: string;
  /** cabeçalhos SEM a chave; ela é acrescentada só no envio */
  headers: Record<string, string>;
  body: Record<string, unknown>;
};

export function buildTextSearchRequest(p: TextSearchParams): TextSearchRequest {
  const { term, includedType } = SEGMENT_QUERY[p.segment];
  const body: Record<string, unknown> = {
    textQuery: `${term} em ${p.cityName}, ${p.uf}`,
    includedType,
    languageCode: "pt-BR",
    regionCode: "BR",
    pageSize: 20,
  };
  if (p.bounds) {
    body.locationRestriction = {
      rectangle: {
        low: { latitude: p.bounds.south, longitude: p.bounds.west },
        high: { latitude: p.bounds.north, longitude: p.bounds.east },
      },
    };
  }
  if (p.pageToken) body.pageToken = p.pageToken;
  return {
    url: TEXT_SEARCH_URL,
    headers: { "Content-Type": "application/json", "X-Goog-FieldMask": FIELD_MASK },
    body,
  };
}

/* ---------------------------- Resposta ---------------------------- */

type AddressComponent = { longText?: string; shortText?: string; types?: string[] };

export type GooglePlace = {
  id?: string;
  displayName?: { text?: string; languageCode?: string };
  formattedAddress?: string;
  addressComponents?: AddressComponent[];
  location?: { latitude?: number; longitude?: number };
  primaryType?: string;
  businessStatus?: "OPERATIONAL" | "CLOSED_TEMPORARILY" | "CLOSED_PERMANENTLY" | string;
  googleMapsUri?: string;
  nationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
};

export type TextSearchResponse = { places?: GooglePlace[]; nextPageToken?: string };

export type PlaceResult = {
  company: Company;
  /** sinais para a interface decidir como exibir — o adaptador não remove nada */
  flags: {
    /** true: o endereço indica outro município; null: o endereço não traz o município */
    outsideCity: boolean | null;
    closed: "temporariamente" | "definitivamente" | null;
  };
};

export type ParsedTextSearch = {
  results: PlaceResult[];
  nextPageToken?: string;
  /** itens sem id ou sem nome (não dá para exibir nem referenciar) */
  invalid: number;
};

function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function component(place: GooglePlace, type: string) {
  return place.addressComponents?.find((c) => c.types?.includes(type))?.longText;
}

/** Converte um lugar do Google para o formato do Radar. Retorna null se faltar id ou nome. */
export function mapPlace(place: GooglePlace, segment: Segment, ctx: CityContext): PlaceResult | null {
  const placeId = place.id?.trim();
  const name = place.displayName?.text?.trim();
  if (!placeId || !name) return null;

  // No Brasil, o município aparece como administrative_area_level_2.
  const municipality = component(place, "administrative_area_level_2") ?? component(place, "locality");
  const district = component(place, "sublocality_level_1") ?? component(place, "sublocality") ?? "";

  const company: Company = {
    id: `google:${placeId}`,
    source: "google",
    sourceId: placeId,
    name,
    segment,
    state: ctx.uf,
    cityCode: ctx.cityCode,
    city: ctx.cityName,
    district,
    address: place.formattedAddress ?? "",
    phone: place.nationalPhoneNumber ?? "",
    hours: place.regularOpeningHours?.weekdayDescriptions?.join(" · ") ?? "",
    hasWebsite: Boolean(place.websiteUri),
    // Sem userRatingCount no retorno, o Google não tem avaliações desta empresa.
    rating: typeof place.rating === "number" ? place.rating : undefined,
    reviews: typeof place.userRatingCount === "number" ? place.userRatingCount : 0,
    lat: place.location?.latitude,
    lng: place.location?.longitude,
    sourceUrl: place.googleMapsUri,
  };

  return {
    company,
    flags: {
      outsideCity: municipality ? normalize(municipality) !== normalize(ctx.cityName) : null,
      closed:
        place.businessStatus === "CLOSED_PERMANENTLY"
          ? "definitivamente"
          : place.businessStatus === "CLOSED_TEMPORARILY"
            ? "temporariamente"
            : null,
    },
  };
}

/** Converte a resposta inteira, mantendo a ordem do Google. */
export function parseTextSearchResponse(json: TextSearchResponse, segment: Segment, ctx: CityContext): ParsedTextSearch {
  const results: PlaceResult[] = [];
  let invalid = 0;
  for (const place of json.places ?? []) {
    const r = mapPlace(place, segment, ctx);
    if (r) results.push(r);
    else invalid++;
  }
  return { results, nextPageToken: json.nextPageToken || undefined, invalid };
}

/* ------------------------------ Envio ------------------------------ */

export class GooglePlacesNotConfiguredError extends Error {
  constructor() {
    super("Google Places não configurado: nenhuma chave foi fornecida.");
    this.name = "GooglePlacesNotConfiguredError";
  }
}

export class GooglePlacesRequestError extends Error {
  status: number;
  constructor(status: number, detail: string) {
    super(`Google Places respondeu ${status}${detail ? `: ${detail}` : ""}`);
    this.name = "GooglePlacesRequestError";
    this.status = status;
  }
}

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}>;

/**
 * Executa uma busca. Exige `apiKey` e `fetchImpl` explícitos: sem chave, falha antes de qualquer
 * requisição. A chave vai só no cabeçalho X-Goog-Api-Key (nunca na URL) e não aparece em erros.
 * Nada é guardado: a resposta é convertida e devolvida.
 */
export async function searchGooglePlaces(
  params: TextSearchParams,
  opts: { apiKey: string | undefined; fetchImpl: FetchLike; signal?: AbortSignal },
): Promise<ParsedTextSearch> {
  const apiKey = opts.apiKey?.trim();
  if (!apiKey) throw new GooglePlacesNotConfiguredError();

  const req = buildTextSearchRequest(params);
  const res = await opts.fetchImpl(req.url, {
    method: "POST",
    headers: { ...req.headers, "X-Goog-Api-Key": apiKey },
    body: JSON.stringify(req.body),
    signal: opts.signal,
  });

  const json = (await res.json().catch(() => null)) as (TextSearchResponse & { error?: { status?: string } }) | null;
  if (!res.ok) {
    // Só o código de status do Google (ex.: PERMISSION_DENIED); nunca a mensagem completa nem a chave.
    const detail = typeof json?.error?.status === "string" ? json.error.status : "";
    throw new GooglePlacesRequestError(res.status, detail.replaceAll(apiKey, "[chave]"));
  }
  return parseTextSearchResponse(json ?? {}, params.segment, params);
}

/* -------------------------- Detalhe de um lugar -------------------------- */

export const PLACE_DETAILS_URL = "https://places.googleapis.com/v1/places/";

/** Mesmos campos da busca, sem o prefixo "places." (Place Details devolve o lugar direto). */
export const DETAILS_FIELD_MASK = FIELD_MASK.split(",")
  .filter((f) => f.startsWith("places."))
  .map((f) => f.slice("places.".length))
  .join(",");

/** Place IDs do Google: letras, números, "_" e "-". Recusa qualquer outra coisa antes de montar a URL. */
export function isPlaceId(value: string) {
  return /^[A-Za-z0-9_-]{10,300}$/.test(value);
}

/**
 * Busca os dados atuais de um lugar pelo place_id (o único dado do Google que pode ser guardado).
 * Usado para reexibir leads salvos. Mesmas regras de chave e erro de `searchGooglePlaces`.
 */
export async function fetchGooglePlace(
  placeId: string,
  segment: Segment,
  ctx: CityContext,
  opts: { apiKey: string | undefined; fetchImpl: FetchLike; signal?: AbortSignal },
): Promise<PlaceResult | null> {
  const apiKey = opts.apiKey?.trim();
  if (!apiKey) throw new GooglePlacesNotConfiguredError();
  if (!isPlaceId(placeId)) return null;

  const res = await opts.fetchImpl(`${PLACE_DETAILS_URL}${placeId}?languageCode=pt-BR&regionCode=BR`, {
    method: "GET",
    headers: { "X-Goog-FieldMask": DETAILS_FIELD_MASK, "X-Goog-Api-Key": apiKey },
    signal: opts.signal,
  });
  const json = (await res.json().catch(() => null)) as (GooglePlace & { error?: { status?: string } }) | null;
  if (res.status === 404) return null;
  if (!res.ok) {
    const detail = typeof json?.error?.status === "string" ? json.error.status : "";
    throw new GooglePlacesRequestError(res.status, detail.replaceAll(apiKey, "[chave]"));
  }
  return json ? mapPlace(json, segment, ctx) : null;
}
