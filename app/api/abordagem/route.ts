import { AiNotConfiguredError, AiRequestError, generateApproach } from "@/lib/ai/abordagem";
import { isAdminUser } from "@/lib/admin";
import { checkAi, readUsage } from "@/lib/plans";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * POST /api/abordagem — gera a primeira mensagem para uma empresa.
 * Exige login. Limite do plano (lib/plans.ts): grátis = total da conta; pagos = por mês (tabela ai_generations).
 */

type Body = {
  companyId?: unknown;
  offer?: unknown;
  sellerName?: unknown;
  offerKind?: unknown;
  opportunity?: unknown;
  company?: { name?: unknown; segment?: unknown; city?: unknown; district?: unknown; hasWebsite?: unknown; rating?: unknown; reviews?: unknown };
};

/** Número dentro da faixa; null se não for. */
function num(v: unknown, min: number, max: number) {
  return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
}

/** Texto limpo e com tamanho máximo; "" se não for texto. */
function text(v: unknown, max: number) {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

export async function POST(request: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ erro: "Entre na sua conta para gerar mensagens." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Body | null;
  const companyId = text(body?.companyId, 320);
  const offer = text(body?.offer, 300);
  const company = {
    name: text(body?.company?.name, 160),
    segment: text(body?.company?.segment, 60),
    city: text(body?.company?.city, 80),
    district: text(body?.company?.district, 80),
    hasWebsite: body?.company?.hasWebsite === true,
    rating: num(body?.company?.rating, 0, 5),
    reviews: num(body?.company?.reviews, 0, 10_000_000),
  };
  const offerKind = text(body?.offerKind, 60);
  const opportunity = text(body?.opportunity, 60);
  if (!companyId || !company.name) return Response.json({ erro: "Empresa inválida." }, { status: 400 });
  if (offer.length < 3) return Response.json({ erro: "Conte o que você vende antes de gerar a mensagem." }, { status: 400 });

  // Limite do plano (grátis: total da conta; pagos: por mês), conferido antes de chamar a IA.
  let left: number;
  try {
    // Conta de dono (ADMIN_EMAILS): acesso total, sem limite de IA.
    const check = isAdminUser(auth.user) ? { ok: true as const, left: 9999 } : checkAi(await readUsage(supabase));
    if (!check.ok) {
      return Response.json({ erro: check.message, upgrade: check.upgrade, limite: "ia", restantes: 0 }, { status: 402 });
    }
    left = check.left;
  } catch (err) {
    console.error("[api/abordagem] uso do plano:", err instanceof Error ? err.message : err, "— rodou supabase/03-planos.sql?");
    return Response.json({ erro: "Não foi possível conferir seu plano agora. Tente de novo em instantes." }, { status: 503 });
  }

  try {
    const message = await generateApproach(
      { offer, offerKind, opportunity, sellerName: text(body?.sellerName, 80), company },
      { apiKey: process.env.ANTHROPIC_API_KEY, signal: AbortSignal.timeout(25_000) },
    );
    const { error: logError } = await supabase.from("ai_generations").insert({ company_id: companyId });
    if (logError) console.error("[api/abordagem] registro de uso:", logError.message);
    return Response.json({ mensagem: message, restantes: left - 1 });
  } catch (err) {
    if (err instanceof AiNotConfiguredError) {
      return Response.json({ erro: "A IA não está configurada: falta ANTHROPIC_API_KEY no .env.local." }, { status: 503 });
    }
    if (err instanceof AiRequestError) {
      console.error("[api/abordagem]", err.message);
      const msg =
        err.status === 401
          ? "A chave da IA foi recusada. Confira ANTHROPIC_API_KEY no .env.local."
          : err.status === 429 || err.status === 529
            ? "A IA está sobrecarregada agora. Tente de novo em alguns segundos."
            : err.status === 400
              ? "A IA recusou o pedido. Confira se há crédito na conta da Anthropic."
              : "A IA não respondeu. Tente de novo.";
      // O motivo técnico ajuda a corrigir a configuração (não contém a chave).
      const detail = err.detail ? ` (Anthropic ${err.status}: ${err.detail})` : ` (Anthropic ${err.status})`;
      return Response.json({ erro: msg + detail }, { status: 502 });
    }
    console.error("[api/abordagem]", err);
    return Response.json({ erro: "Não foi possível gerar a mensagem agora." }, { status: 500 });
  }
}
