import type { Segment } from "@/components/radar/data";

/**
 * Mensagens prontas (sem IA): 3 modelos por segmento, preenchidos com os dados da empresa e do perfil.
 * Sem custo e sem limite. Nada aqui inventa fatos sobre a empresa: só usa nome, bairro e se tem site.
 */

export type TemplateInput = {
  company: { name: string; segment: Segment; district: string; hasWebsite: boolean };
  /** o que o usuário vende, escrito por ele */
  offer: string;
  /** como assina (opcional) */
  sellerName: string;
};

type SegmentCopy = {
  /** como chamar o grupo de negócios: "restaurantes da região" */
  group: string;
  /** três ângulos, um por modelo: por que isso importa para este tipo de negócio */
  angles: [string, string, string];
};

const COPY: Record<Segment, SegmentCopy> = {
  Restaurantes: {
    group: "restaurantes",
    angles: [
      "Muita gente escolhe onde comer pelo celular, olhando cardápio, fotos e horário antes de sair de casa.",
      "Um cardápio online com pedido pelo WhatsApp responde a dúvida de preço antes mesmo da primeira mensagem.",
      "Quem procura restaurante por perto costuma decidir em poucos segundos, pelo que encontra no Google.",
    ],
  },
  Cafeterias: {
    group: "cafeterias",
    angles: [
      "Café é decisão de impulso: quem procura por perto escolhe quem mostra cardápio, fotos e horário na hora.",
      "Uma página simples com cardápio e encomendas pelo WhatsApp ajuda a vender bolos e cafés para levar.",
      "Cafeterias de bairro vivem de cliente que volta, e um canal próprio facilita avisar novidades.",
    ],
  },
  "Clínicas": {
    group: "clínicas",
    angles: [
      "Antes de marcar consulta, o paciente costuma pesquisar a clínica e quer ver especialidades e como agendar.",
      "Agendamento online tira da recepção boa parte das ligações para marcar e remarcar horário.",
      "Uma página clara com especialidades, convênios e localização passa confiança para quem ainda não conhece a clínica.",
    ],
  },
  Academias: {
    group: "academias",
    angles: [
      "Quem pensa em começar a treinar compara academias pelo celular: horários, modalidades e valores.",
      "Uma página com aula experimental e matrícula pelo WhatsApp encurta o caminho de quem está decidindo.",
      "Janeiro e o meio do ano trazem muita gente procurando academia por perto, e quem aparece melhor sai na frente.",
    ],
  },
  "Salões de beleza": {
    group: "salões de beleza",
    angles: [
      "Muita cliente nova chega pelo celular, procurando serviços, fotos dos trabalhos e um jeito rápido de marcar.",
      "Agendamento online deixa a cliente marcar a qualquer hora, sem depender de alguém responder no meio do atendimento.",
      "Uma vitrine com os serviços e os trabalhos do salão ajuda a cliente a escolher antes mesmo de chamar.",
    ],
  },
  "Pet shops": {
    group: "pet shops",
    angles: [
      "Tutores procuram banho e tosa por perto pelo celular e escolhem quem deixa fácil ver serviços e agendar.",
      "Agendamento de banho e tosa online reduz o vai e vem de mensagens para encontrar um horário.",
      "Um catálogo simples com pedido pelo WhatsApp ajuda a vender ração e acessórios para quem é do bairro.",
    ],
  },
  Oficinas: {
    group: "oficinas",
    angles: [
      "Quando o carro dá problema, o motorista procura oficina por perto e liga para quem passa mais confiança.",
      "Uma página com serviços, fotos da oficina e orçamento pelo WhatsApp ajuda o cliente a decidir mais rápido.",
      "Cliente de oficina é fiel quando confia, e uma presença online bem cuidada ajuda a conquistar essa confiança.",
    ],
  },
  Contabilidade: {
    group: "escritórios de contabilidade",
    angles: [
      "Quem abre empresa procura contador pelo Google e quer entender rápido os serviços e como funciona o atendimento.",
      "Uma página com os serviços e um contato direto pelo WhatsApp ajuda a transformar pesquisa em reunião.",
      "MEIs e pequenas empresas da região comparam escritórios online antes de pedir proposta.",
    ],
  },
};

function hello(sellerName: string) {
  return sellerName.trim() ? `Olá, tudo bem? Aqui é ${sellerName.trim()}.` : "Olá, tudo bem?";
}

function where(district: string) {
  return district.trim() ? ` aí em ${district.trim()}` : "";
}

/** Primeira letra minúscula, para encaixar a oferta no meio da frase ("Criação de sites" → "criação de sites"). */
function inline(offer: string) {
  const t = offer.trim().replace(/[.!]+$/, "");
  return t && t[0] === t[0].toUpperCase() && t[1] !== t[1]?.toUpperCase() ? t[0].toLowerCase() + t.slice(1) : t;
}

const BUILDERS: ((i: TemplateInput, c: SegmentCopy) => string)[] = [
  // 1. Observação: começa pelo que viu no Google
  (i, c) => {
    const { name, district, hasWebsite } = i.company;
    const seen = hasWebsite ? "dei uma olhada no perfil de vocês" : "notei que não há um site de vocês cadastrado por lá";
    return [
      `${hello(i.sellerName)} Encontrei ${name} no Google Maps${where(district)} e ${seen}.`,
      `${c.angles[0]} Eu trabalho com ${inline(i.offer)}.`,
      "Posso te mostrar uma ideia rápida, sem compromisso?",
    ].join("\n\n");
  },
  // 2. Benefício: começa pelo que a pessoa oferece
  (i, c) => {
    const { name, hasWebsite } = i.company;
    const why = hasWebsite
      ? `Pensei em ${name} e em como isso poderia somar ao que vocês já têm.`
      : `Como não encontrei um site de ${name}, pensei que poderia ajudar.`;
    return [
      `${hello(i.sellerName)} Trabalho com ${inline(i.offer)} para ${c.group} da região.`,
      `${c.angles[1]} ${why}`,
      "Você é a pessoa certa para conversar sobre isso?",
    ].join("\n\n");
  },
  // 3. Curta e direta
  (i, c) => {
    const { name, district } = i.company;
    return [
      `${hello(i.sellerName)} Vi ${name}${where(district)} e queria fazer uma pergunta rápida.`,
      `${c.angles[2]} É isso que eu faço: ${inline(i.offer)}.`,
      `Topa que eu mande um exemplo de como ficaria para ${name}?`,
    ].join("\n\n");
  },
];

export const TEMPLATE_COUNT = BUILDERS.length;

/** Mensagem pronta número `index` (0, 1, 2…; volta ao início depois do último). */
export function buildTemplate(input: TemplateInput, index: number): string {
  const copy = COPY[input.company.segment] ?? COPY.Restaurantes;
  return BUILDERS[((index % TEMPLATE_COUNT) + TEMPLATE_COUNT) % TEMPLATE_COUNT](input, copy);
}

/* ------------------------- Mensagens de retorno (sem IA) ------------------------- */

/**
 * Mensagem para chamar de novo quem não respondeu. Curta e educada, sem pressão.
 * `contacts`: quantas vezes a pessoa já chamou (a partir do 3º contato, a mensagem encerra com elegância).
 */
export function buildFollowUp(input: TemplateInput, contacts: number, index = 0): string {
  const name = input.company.name.trim();
  const offer = inline(input.offer) || "o que eu faço";
  const sign = input.sellerName.trim() ? `\n\n${input.sellerName.trim()}` : "";
  if (contacts >= 3) {
    return `Oi! Passando uma última vez para não lotar sua caixa. Se em algum momento fizer sentido ter ${offer} para ${name}, é só me chamar aqui. Obrigado pela atenção!${sign}`;
  }
  const versions = [
    `Oi, tudo bem? Voltando aqui sobre a mensagem que mandei para ${name}. Conseguiu dar uma olhada? Se não for o momento, sem problema.${sign}`,
    `Olá! Fiquei pensando em ${name}: posso te mandar um exemplo rápido de como ficaria, sem compromisso? Leva um minuto para ver.${sign}`,
    `Oi! Só para não deixar passar: ainda faz sentido conversarmos sobre ${offer} para ${name}? Me diga o melhor horário, se preferir.${sign}`,
  ];
  return versions[((index % versions.length) + versions.length) % versions.length];
}
