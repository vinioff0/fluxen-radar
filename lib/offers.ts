import type { Company } from "../components/radar/data";

/**
 * O que a pessoa vende → o que conta como oportunidade no Radar.
 * Os sinais vêm do próprio Google Maps (site cadastrado, nota e número de avaliações).
 * São pistas para priorizar, não certezas: a interface diz isso e nunca esconde empresas por conta própria
 * (o filtro "só oportunidades" é sempre escolha da pessoa).
 */

export type OfferKind = "site" | "design" | "trafego" | "google" | "automacao" | "outro";

export type OfferInfo = {
  id: OfferKind;
  /** nome no seletor */
  label: string;
  /** nome curto (chips) */
  short: string;
  /** exemplo do que entra nesta opção */
  examples: string;
  /** como o Radar escolhe as oportunidades, em uma frase */
  rule: string;
  /** rótulo do filtro "só …" (null: esta opção não filtra) */
  onlyLabel: string | null;
  /** plural para "12 de 20 restaurantes …" */
  countLabel: string | null;
};

export const OFFERS: OfferInfo[] = [
  {
    id: "site",
    short: "Sites",
    label: "Sites e landing pages",
    examples: "site, loja virtual, cardápio online",
    rule: "Empresas sem site cadastrado no Google.",
    onlyLabel: "Só empresas sem site",
    countLabel: "sem site",
  },
  {
    id: "design",
    short: "Design",
    label: "Design e identidade visual",
    examples: "logo, identidade visual, materiais",
    rule: "Empresas sem site ou com pouca presença no Google (menos de 20 avaliações).",
    onlyLabel: "Só quem tem pouca presença",
    countLabel: "com pouca presença",
  },
  {
    id: "trafego",
    short: "Tráfego e redes",
    label: "Tráfego pago e redes sociais",
    examples: "anúncios, Instagram, gestão de redes",
    rule: "Empresas pouco vistas no Google (menos de 50 avaliações).",
    onlyLabel: "Só quem é pouco visto",
    countLabel: "pouco vistas",
  },
  {
    id: "google",
    short: "Perfil no Google",
    label: "Perfil no Google e avaliações",
    examples: "Google Meu Negócio, reputação",
    rule: "Empresas com nota abaixo de 4,3 ou menos de 20 avaliações.",
    onlyLabel: "Só nota baixa ou poucas avaliações",
    countLabel: "com nota baixa ou poucas avaliações",
  },
  {
    id: "automacao",
    short: "Automação",
    label: "Automação e atendimento",
    examples: "chatbot, WhatsApp automático, agendamento",
    rule: "Empresas com muito movimento (100 avaliações ou mais): atendem muita gente.",
    onlyLabel: "Só quem tem muito movimento",
    countLabel: "com muito movimento",
  },
  {
    id: "outro",
    short: "Outro",
    label: "Outro serviço",
    examples: "contabilidade, consultoria, sistemas",
    rule: "Sem critério automático: o Radar mostra todas e a IA adapta a mensagem ao que você vende.",
    onlyLabel: null,
    countLabel: null,
  },
];

export const DEFAULT_OFFER: OfferKind = "site";

export function offerInfo(id: string | null | undefined): OfferInfo {
  return OFFERS.find((o) => o.id === id) ?? OFFERS[0];
}

export function isOfferKind(v: unknown): v is OfferKind {
  return typeof v === "string" && OFFERS.some((o) => o.id === v);
}

const fmtRating = (r: number) => r.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * Motivo curto ("Sem site", "Nota 3,9", "12 avaliações"…) quando a empresa é oportunidade
 * para o que a pessoa vende; null quando não é ou quando não há dado para decidir.
 */
export function opportunityReason(kind: OfferKind, c: Pick<Company, "hasWebsite" | "rating" | "reviews">): string | null {
  const reviews = c.reviews;
  switch (kind) {
    case "site":
      return c.hasWebsite ? null : "Sem site";
    case "design":
      if (!c.hasWebsite) return "Sem site";
      return reviews !== undefined && reviews < 20 ? `${reviews} ${reviews === 1 ? "avaliação" : "avaliações"}` : null;
    case "trafego":
      return reviews !== undefined && reviews < 50 ? `${reviews} ${reviews === 1 ? "avaliação" : "avaliações"}` : null;
    case "google":
      if (c.rating !== undefined && c.rating > 0 && c.rating < 4.3) return `Nota ${fmtRating(c.rating)}`;
      return reviews !== undefined && reviews < 20 ? `${reviews} ${reviews === 1 ? "avaliação" : "avaliações"}` : null;
    case "automacao":
      return reviews !== undefined && reviews >= 100 ? `${reviews.toLocaleString("pt-BR")} avaliações` : null;
    case "outro":
      return null;
  }
}

export function isOpportunity(kind: OfferKind, c: Pick<Company, "hasWebsite" | "rating" | "reviews">) {
  return opportunityReason(kind, c) !== null;
}

/** Nota e avaliações em texto curto para a ficha ("4,6 · 132 avaliações"); null sem dados. */
export function ratingText(c: Pick<Company, "rating" | "reviews">): string | null {
  if (c.reviews === undefined) return null;
  if (c.reviews === 0) return "Sem avaliações";
  const count = `${c.reviews.toLocaleString("pt-BR")} ${c.reviews === 1 ? "avaliação" : "avaliações"}`;
  return c.rating ? `Nota ${fmtRating(c.rating)} · ${count}` : count;
}
