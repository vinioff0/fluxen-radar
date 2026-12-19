import { AiNotConfiguredError, AiRequestError } from "@/lib/ai/abordagem";
import { cleanTemplate, generateTemplate } from "@/lib/ai/modelo";
import { isChannel, isTone } from "@/lib/message-templates";
import { isOfferKind } from "@/lib/offers";
import type { User } from "@supabase/supabase-js";
import { isAdminUser } from "@/lib/admin";
import { nextPlan, readUsage, TEMPLATE_AI, templateAiLimitMessage } from "@/lib/plans";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * POST /api/modelos/gerar: a IA escreve um modelo de mensagem (página Mensagens).
 * Exige login. Limite do plano conferido aqui, antes de chamar a IA:
 * grátis = 2 no total; pagos = por mês (lib/plans.ts, TEMPLATE_AI). Uso registrado em template_generations.
 */

function text(v: unknown, max: number) {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function monthStartSaoPaulo() {
  // Início do mês no horário de Brasília (UTC-3, sem horário de verão desde 2019).
  const now = new Date(Date.now() - 3 * 3600_000);
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 3)).toISOString();
}

/** Plano, regra e quantos modelos com IA já foram gerados no período que vale. */
async function templateAiUse(supabase: Awaited<ReturnType<typeof supabaseServer>>, user: User) {
  const usage = await readUsage(supabase);
  // Conta de dono (ADMIN_EMAILS): acesso total, sem limite de modelos com IA.
  const rule = isAdminUser(user) ? { limit: 9999, period: "mes" as const } : TEMPLATE_AI[usage.planId];
  const userId = user.id;
  let query = supabase.from("template_generations").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if (rule.period === "mes") query = query.gte("created_at", monthStartSaoPaulo());
  const { count, error } = await query;
  if (error) throw new Error(error.message);
  return { usage, rule, count: count ?? 0 };
}

export async function POST(request: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ erro: "Entre na sua conta para gerar modelos." }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const offerKind = body?.offerKind;
  const channel = body?.channel;
  const tone = body?.tone;
  if (!isOfferKind(offerKind) || !isChannel(channel) || !isTone(tone)) {
    return Response.json({ erro: "Escolha o serviço, o canal e o tom." }, { status: 400 });
  }

  let left: number;
  try {
    const { usage, rule, count } = await templateAiUse(supabase, auth.user);
    left = rule.limit - count;
    if (left <= 0) {
      return Response.json(
        { erro: templateAiLimitMessage(usage.planId), upgrade: !!nextPlan(usage.planId), restantes: 0 },
        { status: 402 },
      );
    }
  } catch (err) {
    console.error("[api/modelos/gerar] uso do plano:", err instanceof Error ? err.message : err, "— rodou supabase/08-mensagens.sql?");
    return Response.json({ erro: "Não foi possível conferir seu plano agora. Tente de novo em instantes." }, { status: 503 });
  }

  try {
    const raw = await generateTemplate(
      { offerKind, channel, tone, offer: text(body?.offer, 300), differential: text(body?.differential, 160) },
      { apiKey: process.env.ANTHROPIC_API_KEY, signal: AbortSignal.timeout(25_000) },
    );
    const modelo = cleanTemplate(raw);
    if (!modelo) return Response.json({ erro: "A IA não devolveu um modelo. Tente de novo." }, { status: 502 });
    const { error: logError } = await supabase.from("template_generations").insert({});
    if (logError) console.error("[api/modelos/gerar] registro de uso:", logError.message);
    return Response.json({ modelo, restantes: left - 1 });
  } catch (err) {
    if (err instanceof AiNotConfiguredError) {
      return Response.json({ erro: "A IA não está configurada: falta ANTHROPIC_API_KEY." }, { status: 503 });
    }
    if (err instanceof AiRequestError) {
      console.error("[api/modelos/gerar]", err.message);
      const msg =
        err.status === 429 || err.status === 529
          ? "A IA está sobrecarregada agora. Tente de novo em alguns segundos."
          : "A IA não respondeu. Tente de novo.";
      return Response.json({ erro: msg }, { status: 502 });
    }
    console.error("[api/modelos/gerar]", err);
    return Response.json({ erro: "Não foi possível gerar o modelo agora." }, { status: 500 });
  }
}

/** GET: quantos modelos com IA ainda restam (para a página mostrar antes de gerar). */
export async function GET() {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ erro: "Entre na sua conta." }, { status: 401 });
  try {
    const { usage, rule, count } = await templateAiUse(supabase, auth.user);
    return Response.json(
      { plano: usage.planId, limite: rule.limit, periodo: rule.period, usados: count, restantes: Math.max(0, rule.limit - count) },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    console.error("[api/modelos/gerar] GET:", err instanceof Error ? err.message : err);
    return Response.json({ erro: "Não foi possível conferir seu plano agora." }, { status: 503 });
  }
}
