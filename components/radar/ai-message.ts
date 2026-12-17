import type { Company } from "./data";

/** Resultado de pedir a mensagem com IA ao servidor (/api/abordagem, que confere o limite do plano). */
export type AiMessageResult =
  | { ok: true; message: string }
  | { ok: false; limit: { message: string; upgrade: boolean } }
  | { ok: false; error: string };

export async function requestAiMessage(company: Company, profile: { offer: string; sellerName: string }): Promise<AiMessageResult> {
  try {
    const res = await fetch("/api/abordagem", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        companyId: company.id,
        offer: profile.offer,
        sellerName: profile.sellerName,
        company: {
          name: company.name,
          segment: company.segment,
          city: company.city,
          district: company.district,
          hasWebsite: company.hasWebsite,
        },
      }),
    });
    const body = (await res.json().catch(() => null)) as { mensagem?: string; erro?: string; upgrade?: boolean } | null;
    if (res.status === 402) {
      return { ok: false, limit: { message: body?.erro ?? "Você chegou ao limite de mensagens com IA do seu plano.", upgrade: body?.upgrade === true } };
    }
    if (!res.ok || !body?.mensagem) return { ok: false, error: body?.erro ?? "Não foi possível gerar a mensagem." };
    return { ok: true, message: body.mensagem };
  } catch {
    return { ok: false, error: "Não foi possível gerar a mensagem. Confira sua conexão." };
  }
}
