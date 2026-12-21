import { supabaseAdmin } from "./supabase/admin";
import type { BillingCycle, PlanId } from "./plans";

/**
 * Cupons de desconto (tabela public.coupons, supabase/07-precos-e-cupom.sql). SÓ PARA O SERVIDOR.
 * O cupom não dá porcentagem: ele troca o preço por um valor fixo por plano e período.
 * Limite de usos conferido no banco (reserve_coupon), com trava para a última vaga.
 */

export type CouponPrices = Partial<Record<PlanId, Partial<Record<BillingCycle, number>>>>;

export function normalizeCoupon(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toUpperCase().replace(/\s+/g, "");
  return /^[A-Z0-9_-]{3,40}$/.test(code) ? code : null;
}

export function couponCents(prices: CouponPrices | null | undefined, plan: PlanId, cycle: BillingCycle): number | null {
  const value = prices?.[plan]?.[cycle];
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

/** Situação pública do cupom (sem reservar nada): para mostrar o preço com desconto e as vagas. */
export async function couponStatus(code: string, userId?: string) {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from("coupons")
    .select("code, max_uses, prices, active, expires_at")
    .eq("code", code)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data || !data.active || (data.expires_at && new Date(data.expires_at) < new Date())) {
    return { valid: false as const, reason: "invalido" as const };
  }
  const { data: taken, error: takenError } = await db.rpc("coupon_taken", { p_code: code, p_except: userId ?? null });
  if (takenError) throw new Error(takenError.message);
  let alreadyMine = false;
  if (userId) {
    const { data: mine } = await db
      .from("coupon_redemptions")
      .select("status")
      .eq("coupon_code", code)
      .eq("user_id", userId)
      .maybeSingle();
    alreadyMine = mine?.status === "usado";
  }
  const remaining = Math.max(0, data.max_uses - Number(taken ?? 0));
  if (remaining === 0 && !alreadyMine) return { valid: false as const, reason: "esgotado" as const, maxUses: data.max_uses };
  return {
    valid: true as const,
    code: data.code as string,
    prices: data.prices as CouponPrices,
    remaining,
    maxUses: data.max_uses as number,
  };
}

/** Reserva a vaga para esta conta e devolve os preços do cupom (null: não vale ou acabou). */
export async function reserveCoupon(code: string, userId: string): Promise<CouponPrices | null> {
  const { data, error } = await supabaseAdmin().rpc("reserve_coupon", { p_code: code, p_user: userId, p_minutes: 90 });
  if (error) throw new Error(error.message);
  return (data as CouponPrices | null) ?? null;
}

/** Cupom que a conta já usou num pagamento aprovado (mantém o desconto nas renovações). */
export async function usedCouponOf(userId: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin()
    .from("coupon_redemptions")
    .select("coupon_code")
    .eq("user_id", userId)
    .eq("status", "usado")
    .order("used_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return null; // tabela ainda não existe (07 não rodou): segue sem cupom
  return (data?.coupon_code as string | undefined) ?? null;
}

/**
 * Cupom já usado pela conta, com os preços fixos dele (para a troca de plano). Não reserva vaga e
 * vale mesmo que o cupom já não aceite gente nova: quem usou mantém o desconto.
 */
export async function usedCouponPrices(userId: string): Promise<{ code: string; prices: CouponPrices } | null> {
  const code = await usedCouponOf(userId);
  if (!code) return null;
  const { data, error } = await supabaseAdmin().from("coupons").select("prices").eq("code", code).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? { code, prices: data.prices as CouponPrices } : null;
}

/** Pagamento aprovado com cupom: a vaga vira definitiva. Falha aqui não pode travar a liberação do plano. */
export async function markCouponUsed(code: string, userId: string, ref: string) {
  const { error } = await supabaseAdmin().rpc("mark_coupon_used", { p_code: code, p_user: userId, p_ref: ref });
  if (error) console.error("[cupom] marcar uso:", error.message);
}
