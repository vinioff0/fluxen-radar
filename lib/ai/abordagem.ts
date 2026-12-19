/**
 * Geração da mensagem de abordagem com o Claude (API da Anthropic), só no servidor.
 * A chave vem de ANTHROPIC_API_KEY no .env.local e nunca vai para o navegador.
 */

export const AI_MODEL = "claude-haiku-5-5";
const API_URL = "https://api.anthropic.com/v1/messages";

export type ApproachInput = {
  /** o que o usuário vende, escrito por ele */
  offer: string;
  /** tipo de serviço escolhido no Radar (ex.: "Tráfego pago e redes sociais") */
  offerKind: string;
  /** por que esta empresa é oportunidade para esse serviço (ex.: "12 avaliações"); "" se não for */
  opportunity: string;
  /** como assinar (opcional) */
  sellerName: string;
  company: {
    name: string;
    segment: string;
    city: string;
    district: string;
    hasWebsite: boolean;
    rating: number | null;
    reviews: number | null;
  };
};

const SYSTEM = `Você escreve a PRIMEIRA mensagem de WhatsApp de um profissional brasileiro para um pequeno negócio que ele quer ter como cliente.

Regras:
- Português do Brasil, tom cordial e direto, como uma pessoa real escreveria. Nada de linguagem de anúncio.
- No máximo 5 frases curtas, em até 3 parágrafos. Sem listas, sem hashtags, no máximo 1 emoji.
- Cumprimente e cite o nome do negócio. Mostre que você olhou o negócio, usando só os dados fornecidos.
- Se houver um sinal de oportunidade, mencione só ele, com delicadeza e sem criticar, ligado ao serviço oferecido (ex.: sem site para quem faz sites; poucas avaliações para quem faz tráfego ou cuida do perfil no Google; muito movimento para quem faz automação de atendimento).
- Diga em uma frase o que o profissional oferece e o benefício concreto para ESTE tipo de negócio.
- Termine com uma pergunta simples e sem pressão, que convide a responder.
- Não invente fatos (números, preços, prazos, promoções, nomes de pessoas). Nota e avaliações só se vierem nos dados. Não prometa resultados.
- Se o nome de quem assina for fornecido, apresente-se com ele no início. Se não, não use nome nem deixe espaço para preencher.
- Responda SOMENTE com o texto da mensagem, sem aspas e sem comentários.`;

function userPrompt(i: ApproachInput) {
  const c = i.company;
  return [
    `Negócio: ${c.name}`,
    `Segmento: ${c.segment}`,
    `Local: ${[c.district, c.city].filter(Boolean).join(", ")}`,
    `Tem site cadastrado no Google: ${c.hasWebsite ? "sim" : "não"}`,
    ...(c.reviews !== null ? [`Avaliações no Google: ${c.reviews}${c.rating ? ` (nota ${c.rating.toFixed(1).replace(".", ",")})` : ""}`] : []),
    `Tipo de serviço: ${i.offerKind || "(não informado)"}`,
    `Sinal de oportunidade: ${i.opportunity || "(nenhum específico)"}`,
    `O que eu ofereço: ${i.offer}`,
    `Meu nome (para assinar): ${i.sellerName || "(não informado)"}`,
  ].join("\n");
}

export class AiNotConfiguredError extends Error {}
export class AiRequestError extends Error {
  constructor(
    public status: number,
    /** tipo e mensagem do erro devolvidos pela Anthropic, ex.: "not_found_error: model: ..." */
    public detail = "",
  ) {
    super(`Anthropic respondeu ${status}${detail ? `: ${detail}` : ""}`);
  }
}

export async function generateApproach(input: ApproachInput, opts: { apiKey: string | undefined; signal?: AbortSignal }) {
  return askClaude(SYSTEM, userPrompt(input), opts);
}

/** Uma pergunta ao Claude (só no servidor); devolve o texto da resposta. */
export async function askClaude(system: string, user: string, opts: { apiKey: string | undefined; signal?: AbortSignal }) {
  const apiKey = opts.apiKey?.trim();
  if (!apiKey) throw new AiNotConfiguredError("ANTHROPIC_API_KEY ausente");

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: AI_MODEL,
      // O raciocínio do modelo conta dentro de max_tokens: deixa folga para ele e para a mensagem,
      // e pede esforço baixo (a tarefa é simples), o que reduz o raciocínio e o custo.
      max_tokens: 2000,
      output_config: { effort: "low" },
      system,
      messages: [{ role: "user", content: user }],
    }),
    signal: opts.signal,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { type?: string; message?: string } } | null;
    const detail = [body?.error?.type, body?.error?.message].filter(Boolean).join(": ").replaceAll(apiKey, "[chave]");
    throw new AiRequestError(res.status, detail.slice(0, 300));
  }
  const json = (await res.json()) as { content?: { type: string; text?: string }[]; stop_reason?: string };
  const text = (json.content ?? [])
    .filter((b) => b.type === "text")
    .map((b) => b.text ?? "")
    .join("")
    .trim();
  if (!text) {
    // Resposta sem texto: informa o motivo de parada e os tipos de bloco recebidos.
    const kinds = (json.content ?? []).map((b) => b.type).join(", ") || "nenhum";
    throw new AiRequestError(502, `resposta sem texto (parada: ${json.stop_reason ?? "?"}; blocos: ${kinds})`);
  }
  return text;
}
