// Dados FICTÍCIOS, usados apenas na demonstração ilustrativa do hero.
// Nomes de empresas e bairros não correspondem a empresas reais.

export type DemoPlace = {
  id: string;
  name: string;
  district: string;
  hasSite: boolean;
  /** posição do pino no mapa, em % */
  x: number;
  y: number;
};

export const DEMO_CITY = "Florianópolis, SC";
export const DEMO_SEGMENT = "Restaurantes";
export const DEMO_SEGMENTS = ["Restaurantes", "Cafeterias", "Clínicas", "Academias", "Salões de beleza"];

/** 20 empresas (uma busca), 11 sem site. */
export const DEMO_PLACES: DemoPlace[] = [
  { id: "p1", name: "Cantina da Lagoa", district: "Lagoa", hasSite: false, x: 71, y: 38 },
  { id: "p2", name: "Sabor da Ilha", district: "Centro", hasSite: false, x: 44, y: 46 },
  { id: "p3", name: "Bistrô Ponte Velha", district: "Centro", hasSite: true, x: 38, y: 53 },
  { id: "p4", name: "Peixaria Maré Mansa", district: "Saco dos Limões", hasSite: false, x: 52, y: 68 },
  { id: "p5", name: "Restaurante Vento Sul", district: "Trindade", hasSite: true, x: 60, y: 44 },
  { id: "p6", name: "Casa do Pirão", district: "Itacorubi", hasSite: false, x: 64, y: 30 },
  { id: "p7", name: "Prato da Vó Nena", district: "Estreito", hasSite: false, x: 22, y: 50 },
  { id: "p8", name: "Grelha Costeira", district: "Coqueiros", hasSite: true, x: 18, y: 64 },
  { id: "p9", name: "Marmitaria Bom Prato", district: "Capoeiras", hasSite: false, x: 26, y: 36 },
  { id: "p10", name: "Sushi Ponta Norte", district: "Agronômica", hasSite: true, x: 48, y: 28 },
  { id: "p11", name: "Tempero Açoriano", district: "Santo Antônio", hasSite: false, x: 56, y: 16 },
  { id: "p12", name: "Cozinha do Porto", district: "Centro", hasSite: true, x: 41, y: 60 },
  { id: "p13", name: "Quiosque Maré Alta", district: "Campeche", hasSite: false, x: 74, y: 78 },
  { id: "p14", name: "Pizzaria Ilha Bela", district: "Córrego Grande", hasSite: true, x: 69, y: 54 },
  { id: "p15", name: "Restaurante Rendeira", district: "Lagoa", hasSite: false, x: 80, y: 46 },
  { id: "p16", name: "Churrascaria Serra Mar", district: "Kobrasol", hasSite: true, x: 11, y: 42 },
  { id: "p17", name: "Café e Prato Feito Sol", district: "Pantanal", hasSite: false, x: 61, y: 61 },
  { id: "p18", name: "Ostras do Sambaqui", district: "Sambaqui", hasSite: true, x: 34, y: 14 },
  { id: "p19", name: "Massas da Nonna Ilha", district: "Carvoeira", hasSite: true, x: 57, y: 52 },
  { id: "p20", name: "Galeto da Costa", district: "Rio Tavares", hasSite: false, x: 66, y: 72 },
];

export const DEMO_FEATURED_ID = "p2";

export const DEMO_MESSAGE =
  "Olá, tudo bem? Aqui é Ana, da Studio Norte. Encontrei o Sabor da Ilha no Google Maps aí no Centro e notei que não há um site de vocês cadastrado por lá.\n\nPosso te mostrar uma ideia de cardápio online com pedido pelo WhatsApp, sem compromisso?";

export const DEMO_STEPS = [
  { id: "busca", label: "Cidade e segmento", caption: "Você escolhe onde e o quê." },
  { id: "varredura", label: "Varredura", caption: "O Radar busca no Google Maps." },
  { id: "oportunidades", label: "Quem não tem site", caption: "As oportunidades acendem no mapa." },
  { id: "mensagem", label: "Mensagem", caption: "A IA escreve; você envia no WhatsApp." },
] as const;
