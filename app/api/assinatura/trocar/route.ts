import { usedCouponPrices } from "@/lib/coupons";
import {
  cardSubscription,
  ChangeError,
  confirmChange,
  previewChange,
  scheduledChange,
  undoChange,
  voidPendingChange,
  type Choice,
} from "@/lib/plan-change";
import { confirmPixChange, pixPlan, previewPixChange } from "@/lib/pix-change";
import { stripeConfigured } from "@/lib/stripe";
import { supabaseAdminConfigured } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * POST /api/assinatura/trocar { acao, ... }: troca de plano de quem paga no cartão ou no Pix.
 *   situacao  → { agendada, cupom }
 *   previa    { plano, ciclo } → o que a tela mostra (Preview, em lib/plan-change.ts)
 *   confirmar { plano, ciclo, momento, hoje, recorrente, agendada } → { situacao, id, clientSecret? }
 *   anular    → a pessoa desistiu da confirmação do banco: anula a fatura pendente
 *   desfazer  → tira a mudança agendada
 * No Pix (lib/pix-change.ts): previa → PixPreview; confirmar { plano, ciclo, momento, hoje } → { id, clientSecret, valor }.
 * Erros: { erro, codigo }. O usuário vem do login; assinatura, preço e desconto são descobertos aqui.
 */
export async function POST(request: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ erro: "Entre na sua conta." }, { status: 401 });
  if (!stripeConfigured() || !supabaseAdminConfigured()) {
    return Response.json({ erro: "O pagamento on-line ainda não está ligado." }, { status: 503 });
  }
  const userId = auth.user.id;
  const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const { acao, plano, ciclo, momento, hoje, recorrente, agendada } = body;

  try {
    const s = await cardSubscription(userId);
    const pix = s ? null : await pixPlan(userId);
    if (pix) {
      if (acao === "situacao") return Response.json({ agendada: null, cupom: await usedCouponPrices(userId) });
      if (acao === "desfazer") return Response.json({ agendada: null });
      if (acao !== "previa" && acao !== "confirmar") return Response.json({ erro: "Pedido inválido." }, { status: 400 });
      if ((plano !== "essencial" && plano !== "pro") || (ciclo !== "mensal" && ciclo !== "anual")) throw new ChangeError("plano_invalido");
      const choice: Choice = { planId: plano, cycle: ciclo };
      if (acao === "previa") return Response.json(await previewPixChange(pix, choice, userId));
      return Response.json(await confirmPixChange(pix, choice, { id: userId, email: auth.user.email }, { momento, hoje }));
    }
    if (acao === "situacao") {
      return Response.json({ agendada: s && scheduledChange(s), cupom: s && (await usedCouponPrices(userId)) });
    }
    if (!s) throw new ChangeError("sem_assinatura");

    if (acao === "desfazer") {
      if (scheduledChange(s)) await undoChange(s);
      return Response.json({ agendada: null });
    }
    if (acao === "anular") {
      await voidPendingChange(s);
      return Response.json({ ok: true });
    }
    if (acao !== "previa" && acao !== "confirmar") return Response.json({ erro: "Pedido inválido." }, { status: 400 });

    if ((plano !== "essencial" && plano !== "pro") || (ciclo !== "mensal" && ciclo !== "anual")) throw new ChangeError("plano_invalido");
    const choice: Choice = { planId: plano, cycle: ciclo };
    if (acao === "previa") return Response.json(await previewChange(s, choice, userId));
    return Response.json(await confirmChange(s, choice, userId, { momento, hoje, recorrente, agendada }));
  } catch (err) {
    if (err instanceof ChangeError) return Response.json({ erro: err.message, codigo: err.code }, { status: err.status });
    console.error("[api/assinatura/trocar]", acao, err instanceof Error ? err.message : err);
    return Response.json(
      { erro: "Não foi possível falar com o sistema de pagamento agora. Tente de novo em instantes.", codigo: "indisponivel" },
      { status: 503 },
    );
  }
}
