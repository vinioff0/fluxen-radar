// Testes do adaptador Google Places com RESPOSTA SINTÉTICA.
// Nada aqui veio do Google: nomes, ids, telefones e coordenadas foram escritos à mão
// seguindo o formato documentado da Text Search (New). Nenhuma chamada externa é feita.
//
// Rodar:  node --test lib/companies/google-places.test.mjs

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import {
  FIELD_MASK,
  GOOGLE_PLACES_CAPABILITIES,
  GooglePlacesNotConfiguredError,
  GooglePlacesRequestError,
  SEGMENT_QUERY,
  TEXT_SEARCH_URL,
  buildTextSearchRequest,
  parseTextSearchResponse,
  searchGooglePlaces,
} from "./google-places.ts";

const CTX = { uf: "PR", cityCode: "4106902", cityName: "Curitiba" };
const FAKE_KEY = "CHAVE-FALSA-DE-TESTE-123";

const comp = (longText, ...types) => ({ longText, shortText: longText, types });

/** Resposta sintética (falsa). */
const SYNTHETIC = {
  places: [
    {
      id: "SINTETICO_A",
      displayName: { text: "Restaurante Sintético A", languageCode: "pt-BR" },
      formattedAddress: "Rua Fictícia, 100 - Centro, Curitiba - PR, 80000-000, Brasil",
      addressComponents: [
        comp("Centro", "sublocality_level_1", "sublocality", "political"),
        comp("Curitiba", "administrative_area_level_2", "political"),
        comp("Paraná", "administrative_area_level_1", "political"),
      ],
      location: { latitude: -25.43, longitude: -49.27 },
      primaryType: "restaurant",
      businessStatus: "OPERATIONAL",
      googleMapsUri: "https://maps.google.com/?cid=0",
      nationalPhoneNumber: "(41) 0000-0000",
      websiteUri: "https://exemplo.invalid",
      regularOpeningHours: { weekdayDescriptions: ["segunda-feira: 11:00–15:00", "terça-feira: 11:00–15:00"] },
    },
    {
      id: "SINTETICO_B",
      displayName: { text: "Restaurante Sintético B (cidade vizinha)" },
      formattedAddress: "Av. Inventada, 5 - São José dos Pinhais - PR, Brasil",
      addressComponents: [comp("São José dos Pinhais", "administrative_area_level_2", "political")],
      businessStatus: "OPERATIONAL",
    },
    {
      id: "SINTETICO_C",
      displayName: { text: "Restaurante Sintético C (fechado)" },
      formattedAddress: "Rua Exemplo, 1 - Curitiba - PR",
      addressComponents: [comp("curitiba", "administrative_area_level_2")],
      businessStatus: "CLOSED_PERMANENTLY",
    },
    {
      id: "SINTETICO_D",
      displayName: { text: "Restaurante Sintético D (sem endereço estruturado)" },
      businessStatus: "CLOSED_TEMPORARILY",
    },
    { id: "SINTETICO_SEM_NOME" },
    { displayName: { text: "Sem id" } },
  ],
  nextPageToken: "TOKEN_SINTETICO_PAGINA_2",
};

// Qualquer uso do fetch global durante os testes é uma chamada externa indevida.
let originalFetch;
before(() => {
  originalFetch = globalThis.fetch;
  globalThis.fetch = () => {
    throw new Error("Chamada de rede real durante o teste!");
  };
});
after(() => {
  globalThis.fetch = originalFetch;
});

/** fetch falso que registra as chamadas e devolve a resposta indicada. */
function fakeFetch(response, status = 200) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return { ok: status >= 200 && status < 300, status, json: async () => response };
  };
  fn.calls = calls;
  return fn;
}

test("monta a requisição sem chave, com campos e filtros corretos", () => {
  const req = buildTextSearchRequest({
    ...CTX,
    segment: "Restaurantes",
    bounds: { south: -25.65, west: -49.39, north: -25.34, east: -49.18 },
  });
  assert.equal(req.url, TEXT_SEARCH_URL);
  assert.equal(req.headers["X-Goog-FieldMask"], FIELD_MASK);
  assert.equal(req.headers["X-Goog-Api-Key"], undefined, "a chave não entra na requisição montada");
  assert.equal(req.body.textQuery, "restaurantes em Curitiba, PR");
  assert.equal(req.body.includedType, "restaurant");
  assert.equal(req.body.languageCode, "pt-BR");
  assert.equal(req.body.regionCode, "BR");
  assert.equal(req.body.pageSize, 20);
  assert.deepEqual(req.body.locationRestriction, {
    rectangle: { low: { latitude: -25.65, longitude: -49.39 }, high: { latitude: -25.34, longitude: -49.18 } },
  });
  assert.equal(req.body.pageToken, undefined);
  const page2 = buildTextSearchRequest({ ...CTX, segment: "Restaurantes", pageToken: "T2" });
  assert.equal(page2.body.pageToken, "T2");
  assert.equal(page2.body.locationRestriction, undefined);
});

test("campos pedidos incluem telefone, site, nota e avaliações (Enterprise) e não incluem campos Atmosphere", () => {
  const fields = FIELD_MASK.split(",");
  for (const f of ["places.id", "places.displayName", "places.nationalPhoneNumber", "places.websiteUri", "places.rating", "places.userRatingCount", "nextPageToken"]) {
    assert.ok(fields.includes(f), `falta ${f}`);
  }
  for (const f of ["places.reviews", "places.photos", "places.editorialSummary"]) {
    assert.ok(!fields.includes(f), `campo caro ou desnecessário: ${f}`);
  }
});

test("todos os 8 segmentos têm termo de busca e tipo do Google", () => {
  const segs = ["Restaurantes", "Cafeterias", "Clínicas", "Academias", "Salões de beleza", "Pet shops", "Oficinas", "Contabilidade"];
  assert.deepEqual(Object.keys(SEGMENT_QUERY).sort(), [...segs].sort());
  for (const s of segs) {
    assert.match(SEGMENT_QUERY[s].includedType, /^[a-z_]+$/);
    assert.ok(SEGMENT_QUERY[s].term.length > 3);
  }
});

test("converte a resposta sintética para o formato do Radar, mantendo a ordem", () => {
  const parsed = parseTextSearchResponse(SYNTHETIC, "Restaurantes", CTX);
  assert.equal(parsed.results.length, 4, "nenhum resultado válido é descartado");
  assert.equal(parsed.invalid, 2, "itens sem id ou sem nome são contados como inválidos");
  assert.equal(parsed.nextPageToken, "TOKEN_SINTETICO_PAGINA_2");
  assert.deepEqual(
    parsed.results.map((r) => r.company.sourceId),
    ["SINTETICO_A", "SINTETICO_B", "SINTETICO_C", "SINTETICO_D"],
    "ordem do Google preservada",
  );

  const a = parsed.results[0].company;
  assert.equal(a.id, "google:SINTETICO_A");
  assert.equal(a.source, "google");
  assert.equal(a.name, "Restaurante Sintético A");
  assert.equal(a.segment, "Restaurantes");
  assert.equal(a.state, "PR");
  assert.equal(a.cityCode, "4106902");
  assert.equal(a.city, "Curitiba");
  assert.equal(a.district, "Centro");
  assert.equal(a.phone, "(41) 0000-0000");
  assert.equal(a.hasWebsite, true);
  assert.equal(a.hours, "segunda-feira: 11:00–15:00 · terça-feira: 11:00–15:00");
  assert.equal(a.lat, -25.43);
  assert.equal(a.lng, -49.27);
  assert.equal(a.sourceUrl, "https://maps.google.com/?cid=0");
  assert.equal(a.x, undefined, "dados reais não ganham posição do mapa ilustrativo");
});

test("sinaliza (sem remover) cidade vizinha, fechados e endereço sem município", () => {
  const [a, b, c, d] = parseTextSearchResponse(SYNTHETIC, "Restaurantes", CTX).results;
  assert.deepEqual(a.flags, { outsideCity: false, closed: null });
  assert.deepEqual(b.flags, { outsideCity: true, closed: null });
  assert.deepEqual(c.flags, { outsideCity: false, closed: "definitivamente" }, "comparação ignora maiúsculas/acentos");
  assert.deepEqual(d.flags, { outsideCity: null, closed: "temporariamente" });
  assert.equal(d.company.phone, "");
  assert.equal(d.company.hasWebsite, false);
  assert.equal(d.company.district, "");
});

test("resposta vazia não quebra", () => {
  assert.deepEqual(parseTextSearchResponse({}, "Cafeterias", CTX), { results: [], nextPageToken: undefined, invalid: 0 });
});

test("a fonte declara que não permite guardar cópia dos dados", () => {
  assert.equal(GOOGLE_PLACES_CAPABILITIES.storeSnapshot, false);
  assert.equal(GOOGLE_PLACES_CAPABILITIES.map, "google-ou-nenhum");
  assert.equal(GOOGLE_PLACES_CAPABILITIES.attribution, "Google Maps");
});

test("sem chave: falha antes de qualquer requisição", async () => {
  for (const apiKey of [undefined, "", "   "]) {
    const f = fakeFetch(SYNTHETIC);
    await assert.rejects(searchGooglePlaces({ ...CTX, segment: "Restaurantes" }, { apiKey, fetchImpl: f }), GooglePlacesNotConfiguredError);
    assert.equal(f.calls.length, 0);
  }
});

test("com chave falsa e fetch falso: chave só no cabeçalho, POST, resposta convertida", async () => {
  const f = fakeFetch(SYNTHETIC);
  const parsed = await searchGooglePlaces({ ...CTX, segment: "Restaurantes" }, { apiKey: FAKE_KEY, fetchImpl: f });
  assert.equal(f.calls.length, 1);
  const { url, init } = f.calls[0];
  assert.equal(url, TEXT_SEARCH_URL);
  assert.ok(!url.includes(FAKE_KEY), "chave não vai na URL");
  assert.ok(!init.body.includes(FAKE_KEY), "chave não vai no corpo");
  assert.equal(init.method, "POST");
  assert.equal(init.headers["X-Goog-Api-Key"], FAKE_KEY);
  assert.equal(init.headers["X-Goog-FieldMask"], FIELD_MASK);
  assert.equal(parsed.results.length, 4);
});

test("erro do Google: mensagem com status, sem a chave", async () => {
  const f = fakeFetch({ error: { code: 403, status: "PERMISSION_DENIED", message: `API key ${FAKE_KEY} not valid` } }, 403);
  await assert.rejects(
    searchGooglePlaces({ ...CTX, segment: "Restaurantes" }, { apiKey: FAKE_KEY, fetchImpl: f }),
    (err) => {
      assert.ok(err instanceof GooglePlacesRequestError);
      assert.equal(err.status, 403);
      assert.match(err.message, /PERMISSION_DENIED/);
      assert.ok(!err.message.includes(FAKE_KEY), "a chave não aparece no erro");
      return true;
    },
  );
});

test("resposta de erro que não é JSON também é tratada", async () => {
  const f = async () => ({ ok: false, status: 500, json: async () => { throw new SyntaxError("not json"); } });
  await assert.rejects(searchGooglePlaces({ ...CTX, segment: "Oficinas" }, { apiKey: FAKE_KEY, fetchImpl: f }), /respondeu 500$/);
});
