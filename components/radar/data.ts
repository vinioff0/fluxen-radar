/**
 * DADOS DE DEMONSTRAÇÃO.
 * Todas as empresas, endereços e telefones abaixo são fictícios e existem só para
 * seis cidades. A interface não lê este arquivo diretamente: ela usa a fonte de
 * empresas em company-source.ts, que poderá ser trocada por uma API real.
 * Estados e municípios NÃO vêm daqui: vêm do IBGE (lib/localidades.ts).
 */

export type Segment =
  | "Restaurantes"
  | "Cafeterias"
  | "Clínicas"
  | "Academias"
  | "Salões de beleza"
  | "Pet shops"
  | "Oficinas"
  | "Contabilidade";

export const SEGMENTS: Segment[] = [
  "Restaurantes",
  "Cafeterias",
  "Clínicas",
  "Academias",
  "Salões de beleza",
  "Pet shops",
  "Oficinas",
  "Contabilidade",
];

/** Nome no singular e gênero, para frases como “Nenhum restaurante sem site em …”. */
export const SEGMENT_SINGULAR: Record<Segment, { noun: string; feminine: boolean }> = {
  Restaurantes: { noun: "restaurante", feminine: false },
  Cafeterias: { noun: "cafeteria", feminine: true },
  "Clínicas": { noun: "clínica", feminine: true },
  Academias: { noun: "academia", feminine: true },
  "Salões de beleza": { noun: "salão de beleza", feminine: false },
  "Pet shops": { noun: "pet shop", feminine: false },
  Oficinas: { noun: "oficina", feminine: true },
  Contabilidade: { noun: "escritório de contabilidade", feminine: false },
};

/** "Nenhum restaurante" / "Nenhuma clínica"; sem segmento: "Nenhuma empresa". */
export function noneOf(segment?: Segment) {
  if (!segment) return "Nenhuma empresa";
  const s = SEGMENT_SINGULAR[segment];
  return `${s.feminine ? "Nenhuma" : "Nenhum"} ${s.noun}`;
}

/** De onde veio o registro: "demo" (fictício) ou "google" (Google Places, via /api/empresas). */
export type CompanySourceId = "demo" | "google";

export type Company = {
  /**
   * Identificador interno estável: "<fonte>:<id na fonte>".
   * Não depende da posição na lista nem do nome da cidade.
   */
  id: string;
  source: CompanySourceId;
  /** identificador da empresa dentro da própria fonte */
  sourceId: string;
  name: string;
  segment: Segment;
  state: string;
  /** código IBGE do município (7 dígitos) — identificador interno da cidade */
  cityCode: string;
  /** nome do município, só para exibição */
  city: string;
  district: string;
  address: string;
  phone: string;
  hours: string;
  hasWebsite: boolean;
  /** nota média no Google (1 a 5); ausente: sem dado */
  rating?: number;
  /** número de avaliações no Google; ausente: sem dado (0 = nenhuma avaliação) */
  reviews?: number;
  /** posição no mapa ilustrativo, em % (dados de demonstração). Sem valor, o mapa calcula uma posição. */
  x?: number;
  y?: number;
  /** coordenadas reais (fontes reais). Não persistir: regras de cada fonte. */
  lat?: number;
  lng?: number;
  /** link para a página da empresa na fonte (ex.: Google Maps) */
  sourceUrl?: string;
  /** sinais da fonte real: a interface mostra, mas não esconde a empresa */
  flags?: {
    /** true: o endereço indica outro município; null: o endereço não traz o município */
    outsideCity: boolean | null;
    closed: "temporariamente" | "definitivamente" | null;
  };
};

export type CityInfo = {
  /** código IBGE do município */
  code: string;
  name: string;
  state: string;
  districts: { name: string; x: number; y: number }[];
};

/** Cidades que têm empresas fictícias de demonstração (com rótulos de bairro para o mapa ilustrativo). */
export const DEMO_CITIES: CityInfo[] = [
  {
    code: "4106902",
    name: "Curitiba",
    state: "PR",
    districts: [
      { name: "Centro", x: 48, y: 52 },
      { name: "Batel", x: 66, y: 34 },
      { name: "Água Verde", x: 58, y: 76 },
      { name: "Mercês", x: 22, y: 36 },
      { name: "Ahú", x: 36, y: 14 },
    ],
  },
  {
    code: "4113700",
    name: "Londrina",
    state: "PR",
    districts: [
      { name: "Centro", x: 50, y: 48 },
      { name: "Gleba Palhano", x: 26, y: 72 },
      { name: "Higienópolis", x: 70, y: 30 },
    ],
  },
  {
    code: "3550308",
    name: "São Paulo",
    state: "SP",
    districts: [
      { name: "Pinheiros", x: 28, y: 50 },
      { name: "Vila Mariana", x: 62, y: 72 },
      { name: "Mooca", x: 78, y: 40 },
      { name: "Santana", x: 52, y: 14 },
    ],
  },
  {
    code: "3509502",
    name: "Campinas",
    state: "SP",
    districts: [
      { name: "Cambuí", x: 60, y: 38 },
      { name: "Taquaral", x: 72, y: 18 },
      { name: "Centro", x: 42, y: 60 },
    ],
  },
  {
    code: "3106200",
    name: "Belo Horizonte",
    state: "MG",
    districts: [
      { name: "Savassi", x: 58, y: 54 },
      { name: "Lourdes", x: 38, y: 40 },
      { name: "Pampulha", x: 44, y: 12 },
      { name: "Sion", x: 66, y: 80 },
    ],
  },
  {
    code: "2611606",
    name: "Recife",
    state: "PE",
    districts: [
      { name: "Boa Viagem", x: 64, y: 78 },
      { name: "Casa Forte", x: 30, y: 22 },
      { name: "Recife Antigo", x: 76, y: 34 },
    ],
  },
];

const DDD: Record<string, string> = { Curitiba: "41", Londrina: "43", "São Paulo": "11", Campinas: "19", "Belo Horizonte": "31", Recife: "81" };

type Seed = [name: string, segment: Segment, district: string, street: string, x: number, y: number, website: boolean];

const SEEDS: Record<string, Seed[]> = {
  Curitiba: [
    ["Café Grão do Bairro", "Cafeterias", "Batel", "Rua das Araucárias, 1200", 64, 30, false],
    ["Cantina Dona Lia", "Restaurantes", "Centro", "Rua Pinhão Doce, 88", 46, 56, true],
    ["Clínica Vida Plena", "Clínicas", "Água Verde", "Av. dos Ipês, 410", 60, 72, true],
    ["Academia Ponto Forte", "Academias", "Mercês", "Rua Ervas Finas, 35", 24, 42, false],
    ["Studio Bela Forma", "Salões de beleza", "Batel", "Alameda Gralha Azul, 77", 72, 40, false],
    ["Pet Amigo Fiel", "Pet shops", "Ahú", "Rua Pitanga, 512", 38, 20, true],
    ["Oficina Roda Viva", "Oficinas", "Centro", "Rua do Mate, 1500", 54, 46, false],
    ["Contábil Horizonte", "Contabilidade", "Água Verde", "Rua Serra Verde, 260", 50, 82, true],
    ["Moagem Café & Pão", "Cafeterias", "Centro", "Praça das Flores, 14", 40, 62, false],
    ["Bistrô Araucária", "Restaurantes", "Batel", "Rua Neblina, 930", 78, 24, true],
  ],
  Londrina: [
    ["Sabor da Gleba", "Restaurantes", "Gleba Palhano", "Av. Café Norte, 300", 28, 68, true],
    ["Clínica Sorriso Norte", "Clínicas", "Centro", "Rua Terra Roxa, 52", 52, 50, false],
    ["Academia Pulso", "Academias", "Higienópolis", "Rua Ipê Amarelo, 1100", 70, 34, false],
    ["Pet Mania Londrina", "Pet shops", "Centro", "Rua Cerejeira, 18", 44, 40, true],
  ],
  "São Paulo": [
    ["Empório Pinheiral", "Restaurantes", "Pinheiros", "Rua Jabuticaba, 455", 30, 46, true],
    ["Café Vila Aurora", "Cafeterias", "Vila Mariana", "Rua Manacá, 87", 60, 68, false],
    ["Clínica Bem Viver", "Clínicas", "Mooca", "Rua Paineira, 1203", 76, 44, true],
    ["Studio Fio de Ouro", "Salões de beleza", "Pinheiros", "Rua Quaresmeira, 64", 22, 58, false],
    ["Oficina Motor Leve", "Oficinas", "Santana", "Av. Jequitibá, 2010", 50, 18, false],
    ["Escritório Conta Certa", "Contabilidade", "Vila Mariana", "Rua Cambuci, 333", 68, 80, true],
    ["Academia Corpo Ativo", "Academias", "Mooca", "Rua Sabiá, 901", 84, 30, true],
  ],
  Campinas: [
    ["Cambuí Bistrô", "Restaurantes", "Cambuí", "Rua Jatobá, 210", 58, 34, true],
    ["Pet Taquaral", "Pet shops", "Taquaral", "Rua do Lago, 75", 70, 20, false],
    ["Clínica Dente Bom", "Clínicas", "Centro", "Rua Ingá, 640", 40, 58, true],
    ["Café Estação", "Cafeterias", "Centro", "Praça da Estação, 9", 48, 66, false],
  ],
  "Belo Horizonte": [
    ["Quintal Mineiro", "Restaurantes", "Savassi", "Rua Pequi, 120", 56, 50, true],
    ["Café Serra Azul", "Cafeterias", "Lourdes", "Rua Ipê Roxo, 48", 36, 44, false],
    ["Academia Montanha", "Academias", "Pampulha", "Av. da Lagoa, 3100", 46, 16, true],
    ["Studio Lourdes Hair", "Salões de beleza", "Lourdes", "Rua Candeia, 270", 30, 34, false],
    ["Clínica Sion Saúde", "Clínicas", "Sion", "Rua Aroeira, 880", 64, 76, true],
  ],
  Recife: [
    ["Maré Boa Restaurante", "Restaurantes", "Boa Viagem", "Av. Beira-Mar, 1500", 62, 74, true],
    ["Café Casa Forte", "Cafeterias", "Casa Forte", "Rua Baobá, 31", 30, 26, false],
    ["Oficina Porto Novo", "Oficinas", "Recife Antigo", "Rua do Cais, 210", 74, 38, false],
    ["Contábil Capibaribe", "Contabilidade", "Casa Forte", "Rua Macaxeira, 77", 40, 30, true],
  ],
};

const HOURS = ["Seg a Sáb · 8h às 18h", "Seg a Sex · 9h às 19h", "Ter a Dom · 11h às 23h", "Seg a Sáb · 7h às 20h"];

/** "Café Grão do Bairro" → "cafe-grao-do-bairro" */
function slug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Id na fonte de demonstração: código IBGE da cidade + nome da empresa.
 * Reordenar ou acrescentar empresas não muda o id das existentes.
 */
function demoSourceId(cityCode: string, name: string) {
  return `${cityCode}-${slug(name)}`;
}

export const DEMO_COMPANIES: Company[] = Object.entries(SEEDS).flatMap(([city, seeds]) => {
  const info = DEMO_CITIES.find((c) => c.name === city)!;
  return seeds.map(([name, segment, district, street, x, y, hasWebsite], i) => ({
    id: `demo:${demoSourceId(info.code, name)}`,
    source: "demo" as const,
    sourceId: demoSourceId(info.code, name),
    name,
    segment,
    state: info.state,
    cityCode: info.code,
    city,
    district,
    address: `${street} — ${district}`,
    phone: `(${DDD[city]}) 0000-0000`,
    hours: HOURS[i % HOURS.length],
    hasWebsite,
    // Nota e avaliações fictícias e fixas (variam por empresa), para a demonstração ter oportunidades de todos os tipos.
    rating: [4.8, 4.1, 4.6, 3.9, 4.4, 4.7][(i + name.length) % 6],
    reviews: [8, 230, 41, 15, 120, 64, 3, 310][(i * 3 + name.length) % 8],
    x,
    y,
  }));
});

/**
 * Ids da versão anterior ("pr-curitiba-0", baseados na posição na lista) → ids estáveis.
 * Usado só para migrar leads já salvos no navegador. Calculado sobre a ordem original de SEEDS.
 */
export const LEGACY_DEMO_IDS: Record<string, string> = Object.fromEntries(
  Object.entries(SEEDS).flatMap(([city, seeds]) => {
    const info = DEMO_CITIES.find((c) => c.name === city)!;
    return seeds.map(([name], i) => [
      `${info.state}-${city}-${i}`.toLowerCase().replace(/\s+/g, "-"),
      `demo:${demoSourceId(info.code, name)}`,
    ]);
  }),
);
