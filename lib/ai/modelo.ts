import { offerInfo, type OfferKind } from "../offers";
import { channelLabel, type Channel, type Tone } from "../message-templates";
import { askClaude } from "./abordagem";

/**
 * Página Mensagens: a IA escreve um MODELO (com variáveis), não uma mensagem para uma empresa.
 * O modelo é preenchido depois com os dados reais de cada empresa (lib/message-templates.ts).
 */

export type TemplateRequest = {
  offerKind: OfferKind;
  /** o que a pessoa vende, escrito por ela (opcional) */
  offer: string;
  channel: Channel;
  tone: Tone;
  /** diferencial opcional, ex.: "entrego em 7 dias" */
  differential: string;
};

const TONE_TEXT: Record<Tone, string> = {
  amigavel: "amigável e próximo, como uma conversa entre vizinhos de bairro",
  profissional: "profissional e cordial, sem formalidade exagerada",
  direto: "direto e objetivo, frases bem curtas",
};

const SYSTEM = `Você escreve MODELOS de primeira mensagem de prospecção, em português do Brasil, para um profissional que vende serviços a pequenos negócios locais.

O modelo usa variáveis entre chaves, que o sistema preenche depois com dados reais:
- {nome}: nome da empresa
- {bairro}: bairro da empresa
- {cidade}: cidade
- {segmento}: tipo de negócio no plural e em minúsculas (ex.: barbearias)
- {observacao}: uma frase curta, já escrita pelo sistema a partir dos dados do Google, que completa "Encontrei {nome} no Google e ..." (ex.: "vi que vocês ainda não têm um site cadastrado por lá")
- {oferta}: o que o profissional vende, para encaixar no meio da frase
- {meu_nome}: nome de quem assina
Variações: {Oi, tudo bem?|Olá, tudo certo?} faz o sistema escolher uma das opções em cada envio. Use 1 ou 2 variações, no máximo.

Regras:
- Use {nome} e {observacao} exatamente uma vez cada, e {observacao} sempre depois de "e", como no exemplo acima.
- Não use nenhuma variável além das listadas. Não invente números, prazos, preços, promoções, depoimentos ou resultados; não crie urgência falsa.
- O diferencial informado pode ser citado como está, sem exagerar.
- WhatsApp: no máximo 5 frases curtas, em até 3 parágrafos, no máximo 1 emoji. Ligação: roteiro falado curto, em até 3 parágrafos. E-mail: comece com "Assunto: ..." na primeira linha, depois o texto, e termine com {meu_nome}.
- Termine com uma pergunta simples, sem pressão.
- Responda SOMENTE com o texto do modelo, sem aspas e sem comentários.`;

export function generateTemplate(r: TemplateRequest, opts: { apiKey: string | undefined; signal?: AbortSignal }) {
  const info = offerInfo(r.offerKind);
  const user = [
    `Tipo de serviço: ${info.label} (${info.examples})`,
    `O que eu vendo, nas minhas palavras: ${r.offer || "(use o tipo de serviço)"}`,
    `Canal: ${channelLabel(r.channel)}`,
    `Tom: ${TONE_TEXT[r.tone]}`,
    `Diferencial: ${r.differential || "(nenhum)"}`,
  ].join("\n");
  return askClaude(SYSTEM, user, opts);
}

/** Remove variáveis que o sistema não conhece (a IA às vezes inventa uma), mantendo as variações {a|b}. */
export function cleanTemplate(text: string) {
  const known = new Set(["nome", "bairro", "cidade", "segmento", "observacao", "oferta", "meu_nome"]);
  return text
    .replace(/^["“”]+|["“”]+$/g, "")
    .replace(/\{([^{}|]*)\}/g, (whole, inner: string) => (known.has(inner.trim().toLowerCase()) ? whole : ""))
    .trim()
    .slice(0, 2000);
}
