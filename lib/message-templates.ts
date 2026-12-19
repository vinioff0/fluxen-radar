import type { OfferKind } from "./offers";

/**
 * Modelos de mensagem com variáveis, usados na página Mensagens e na ficha da empresa.
 *
 * Variáveis: {nome}, {bairro}, {cidade}, {segmento}, {meu_nome}, {oferta}, {observacao}.
 * Variações: {Oi, tudo bem?|Olá, tudo certo?} escolhe uma das opções (muda de empresa para empresa).
 *
 * {observacao} é a única frase "sobre a empresa" e sai SEMPRE dos dados reais do Google
 * (site cadastrado, nota, avaliações), conforme o que a pessoa vende. Nada é inventado:
 * sem um sinal claro, vira uma frase neutra ("dei uma olhada no perfil de vocês").
 */

export type Channel = "whatsapp" | "ligacao" | "email";

export const CHANNELS: { id: Channel; label: string }[] = [
  { id: "whatsapp", label: "WhatsApp" },
  { id: "ligacao", label: "Ligação" },
  { id: "email", label: "E-mail" },
];

export function channelLabel(c: Channel) {
  return CHANNELS.find((x) => x.id === c)?.label ?? "WhatsApp";
}

export function isChannel(v: unknown): v is Channel {
  return v === "whatsapp" || v === "ligacao" || v === "email";
}

export type Tone = "amigavel" | "profissional" | "direto";

export const TONES: { id: Tone; label: string }[] = [
  { id: "amigavel", label: "Tom amigável" },
  { id: "profissional", label: "Tom profissional" },
  { id: "direto", label: "Tom direto" },
];

export function isTone(v: unknown): v is Tone {
  return v === "amigavel" || v === "profissional" || v === "direto";
}

export type MessageTemplate = {
  /** "lib:…" para os da biblioteca; uuid para os da pessoa */
  id: string;
  name: string;
  channel: Channel;
  offer: OfferKind;
  body: string;
  isDefault: boolean;
  /** modelo da biblioteca do Fluxen (só leitura) */
  library?: boolean;
};

export const VARIABLES: { key: string; label: string }[] = [
  { key: "nome", label: "Nome da empresa" },
  { key: "bairro", label: "Bairro" },
  { key: "cidade", label: "Cidade" },
  { key: "segmento", label: "Segmento" },
  { key: "observacao", label: "O que você notou (dados do Google)" },
  { key: "oferta", label: "O que você vende" },
  { key: "meu_nome", label: "Seu nome" },
];

/* --------------------------- Preenchimento --------------------------- */

export type RenderContext = {
  company: {
    name: string;
    segment: string;
    district: string;
    city: string;
    hasWebsite: boolean;
    rating?: number;
    reviews?: number;
  };
  offerKind: OfferKind;
  /** o que a pessoa vende, escrito por ela (ou o nome do tipo de serviço) */
  offer: string;
  sellerName: string;
};

const NEUTRAL = "dei uma olhada no perfil de vocês";

/** A frase {observacao}: só o que os dados do Google mostram, ligada ao que a pessoa vende. */
export function observation(ctx: RenderContext): string {
  const c = ctx.company;
  const reviews = typeof c.reviews === "number" ? c.reviews : null;
  const rating = typeof c.rating === "number" ? c.rating : null;
  const noSite = "vi que vocês ainda não têm um site cadastrado por lá";
  const fewReviews = (n: number) => `vi que o perfil de vocês tem ${n} ${n === 1 ? "avaliação" : "avaliações"} por lá`;
  switch (ctx.offerKind) {
    case "site":
      return c.hasWebsite ? NEUTRAL : noSite;
    case "design":
      if (!c.hasWebsite) return noSite;
      return reviews !== null && reviews < 20 ? fewReviews(reviews) : NEUTRAL;
    case "trafego":
      return reviews !== null && reviews < 50 ? fewReviews(reviews) : NEUTRAL;
    case "google":
      if (rating !== null && rating > 0 && rating < 4.3) {
        return `vi que a nota de vocês por lá está em ${rating.toFixed(1).replace(".", ",")}`;
      }
      return reviews !== null && reviews < 20 ? fewReviews(reviews) : NEUTRAL;
    case "automacao":
      return reviews !== null && reviews >= 100
        ? `vi que vocês têm mais de ${Math.floor(reviews / 10) * 10} avaliações por lá, sinal de bastante movimento`
        : NEUTRAL;
    default:
      return NEUTRAL;
  }
}

/** Primeira letra minúscula para encaixar no meio da frase ("Criação de sites" → "criação de sites"). */
function inline(text: string) {
  const t = text.trim().replace(/[.!]+$/, "");
  return t && t[0] === t[0].toUpperCase() && t[1] !== t[1]?.toUpperCase() ? t[0].toLowerCase() + t.slice(1) : t;
}

/** Número estável a partir de um texto (a mesma empresa recebe sempre a mesma variação). */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Preenche um modelo. `seed` escolhe as variações {a|b}: use o id da empresa para a mensagem real
 * e um número qualquer para "Outra variação" na prévia.
 */
export function renderTemplate(body: string, ctx: RenderContext, seed: string | number = 0): string {
  const c = ctx.company;
  const values: Record<string, string> = {
    nome: c.name.trim(),
    bairro: c.district.trim() || c.city.trim(),
    cidade: c.city.trim(),
    segmento: c.segment.trim().toLowerCase(),
    observacao: observation(ctx),
    oferta: inline(ctx.offer) || "o que eu faço",
    meu_nome: ctx.sellerName.trim(),
  };
  let n = 0;
  const base = typeof seed === "number" ? seed : hash(seed);
  const out = body.replace(/\{([^{}]*)\}/g, (whole, inner: string) => {
    const key = inner.trim().toLowerCase();
    if (!inner.includes("|")) return key in values ? values[key] : whole;
    const options = inner.split("|").map((o) => o.trim());
    return options[(base + n++ * 7) % options.length];
  });
  return tidy(out);
}

/** Arruma o que sobra de variáveis vazias ("Aqui é ." → sem a frase; espaços duplos). */
function tidy(text: string) {
  return text
    .replace(/Aqui é\s*\./g, "")
    .replace(/[ \t]+([,.!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Empresa de exemplo para a prévia "Como o lead vai ler". */
export const SAMPLE_COMPANY: RenderContext["company"] = {
  name: "Barbearia Exemplo",
  segment: "Barbearias",
  district: "Centro",
  city: "Florianópolis",
  hasWebsite: false,
  rating: 4.1,
  reviews: 14,
};

/** Exemplo que mostra o sinal do tipo escolhido (sem site, poucas avaliações, muito movimento…). */
export function sampleFor(kind: OfferKind): RenderContext["company"] {
  if (kind === "automacao") return { ...SAMPLE_COMPANY, hasWebsite: true, rating: 4.7, reviews: 236 };
  return SAMPLE_COMPANY;
}

/* ----------------------------- Biblioteca ----------------------------- */

type LibEntry = { slug: string; name: string; channel: Channel; body: string };

const HELLO = "{Oi, tudo bem?|Olá, tudo certo?|Opa, tudo bem?} Aqui é {meu_nome}.";

const SHARED: LibEntry[] = [
  {
    slug: "seguimento",
    name: "Seguimento: sem resposta",
    channel: "whatsapp",
    body: "{Oi|Olá}, tudo bem? Voltando aqui sobre a mensagem que mandei para {nome}. Conseguiu dar uma olhada? Se não for o momento, sem problema.",
  },
  {
    slug: "ligacao",
    name: "Roteiro de ligação",
    channel: "ligacao",
    body:
      "Bom dia! Falo com o responsável por {nome}? Aqui é {meu_nome}.\n\n" +
      "Liguei porque encontrei vocês no Google e {observacao}. Eu trabalho com {oferta} para {segmento} da região.\n\n" +
      "Você teria dois minutos para eu explicar como funciona? Se preferir, mando os detalhes pelo WhatsApp.",
  },
  {
    slug: "email",
    name: "E-mail curto",
    channel: "email",
    body:
      "Assunto: Uma ideia para {nome}\n\n" +
      "Olá, tudo bem?\n\n" +
      "Encontrei {nome} no Google e {observacao}. Trabalho com {oferta} para {segmento} em {cidade} e pensei em vocês.\n\n" +
      "Posso enviar um exemplo rápido de como ficaria? Sem compromisso.\n\n" +
      "{meu_nome}",
  },
];

const BY_OFFER: Record<OfferKind, LibEntry[]> = {
  site: [
    {
      slug: "padrao",
      name: "Site: observação",
      channel: "whatsapp",
      body: `${HELLO} Achei {nome} no Google e {observacao}. {Montei|Preparei} uma ideia de como ficaria o site de vocês, com o botão de WhatsApp em destaque.\n\nPosso te mostrar?`,
    },
    {
      slug: "google",
      name: "Site: quem procura no Google",
      channel: "whatsapp",
      body: `${HELLO} Muita gente procura {segmento} em {bairro} pelo celular e escolhe quem mostra serviços, fotos e contato na hora.\n\nVi {nome} no Google e {observacao}. Trabalho com {oferta}. Topa ver um exemplo?`,
    },
  ],
  design: [
    {
      slug: "padrao",
      name: "Design: primeira impressão",
      channel: "whatsapp",
      body: `${HELLO} Encontrei {nome} no Google e {observacao}.\n\nTrabalho com {oferta} e acredito que uma identidade bem cuidada ajudaria vocês a passar mais confiança para quem ainda não conhece. Posso te mandar umas ideias?`,
    },
    {
      slug: "redes",
      name: "Design: posts e materiais",
      channel: "whatsapp",
      body: `${HELLO} Vi {nome} aqui em {bairro} e pensei em vocês. Faço {oferta} para {segmento} da região: logo, posts e materiais que deixam tudo com a mesma cara.\n\nFaz sentido conversarmos?`,
    },
  ],
  trafego: [
    {
      slug: "padrao",
      name: "Tráfego: aparecer mais",
      channel: "whatsapp",
      body: `${HELLO} Achei {nome} no Google e {observacao}.\n\nTrabalho com {oferta} e ajudo {segmento} de {cidade} a aparecer para quem está procurando por perto. Posso te explicar em dois minutos como funcionaria para vocês?`,
    },
    {
      slug: "instagram",
      name: "Tráfego: Instagram e anúncios",
      channel: "whatsapp",
      body: `${HELLO} Vi {nome} em {bairro} e queria fazer uma pergunta rápida: hoje vocês fazem algum anúncio no Instagram ou no Google?\n\nEu cuido de {oferta} para {segmento} da região. Se fizer sentido, te mostro um plano simples.`,
    },
  ],
  google: [
    {
      slug: "padrao",
      name: "Google: perfil e avaliações",
      channel: "whatsapp",
      body: `${HELLO} Encontrei {nome} no Google Maps e {observacao}.\n\nTrabalho com {oferta}: ajudo negócios a cuidar do perfil e a pedir avaliações para os clientes satisfeitos. Posso te mostrar como funciona?`,
    },
    {
      slug: "busca",
      name: "Google: aparecer na busca",
      channel: "whatsapp",
      body: `${HELLO} Quem procura {segmento} em {bairro} decide muito pelo perfil do Google: fotos, nota e respostas.\n\nVi {nome} por lá e {observacao}. Faço {oferta}. Topa uma conversa rápida?`,
    },
  ],
  automacao: [
    {
      slug: "padrao",
      name: "Automação: atendimento",
      channel: "whatsapp",
      body: `${HELLO} Achei {nome} no Google e {observacao}.\n\nTrabalho com {oferta}: o WhatsApp responde as dúvidas comuns e agenda sozinho, e a equipe fica com o que importa. Posso te mostrar um exemplo?`,
    },
    {
      slug: "agenda",
      name: "Automação: agendamento",
      channel: "whatsapp",
      body: `${HELLO} Pergunta rápida: hoje vocês marcam os horários pelo WhatsApp, um por um?\n\nEu faço {oferta} para {segmento} de {cidade}, com agendamento automático e lembrete para o cliente. Faz sentido conversarmos?`,
    },
  ],
  outro: [
    {
      slug: "padrao",
      name: "Apresentação simples",
      channel: "whatsapp",
      body: `${HELLO} Encontrei {nome} no Google e {observacao}.\n\nTrabalho com {oferta} para {segmento} da região. Posso te explicar rapidinho como funciona?`,
    },
  ],
};

/** Modelos da biblioteca para um tipo de oferta (o primeiro é o padrão). */
export function libraryFor(kind: OfferKind): MessageTemplate[] {
  return [...BY_OFFER[kind], ...SHARED].map((e, i) => ({
    id: `lib:${kind}:${e.slug}`,
    name: e.name,
    channel: e.channel,
    offer: kind,
    body: e.body,
    isDefault: i === 0,
    library: true,
  }));
}
