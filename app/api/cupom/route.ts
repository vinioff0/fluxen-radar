import { couponStatus, normalizeCoupon, usedCouponOf } from "@/lib/coupons";
import { supabaseAdminConfigured } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * GET /api/cupom?codigo=FLUXENOFF → { valido, codigo, precos, restantes, total } ou { valido: false, erro }
 * Só consulta: não reserva vaga (a reserva acontece ao abrir o pagamento, em /api/assinatura).
 * Funciona sem login (página de apresentação). Logado e sem código: devolve o cupom que a conta já usou.
 */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!supabaseAdminConfigured()) return Response.json({ valido: false, erro: "Cupons indisponíveis agora." }, { headers });

  const raw = new URL(request.url).searchParams.get("codigo");
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  const userId = data.user?.id;

  let code = raw ? normalizeCoupon(raw) : null;
  if (raw && !code) return Response.json({ valido: false, erro: "Este cupom não existe." }, { headers });
  if (!code && userId) code = await usedCouponOf(userId);
  if (!code) return Response.json({ valido: false }, { headers });

  try {
    const s = await couponStatus(code, userId);
    if (!s.valid) {
      return Response.json(
        {
          valido: false,
          erro: s.reason === "esgotado" ? `As ${s.maxUses} vagas deste cupom já foram usadas.` : "Este cupom não existe ou já venceu.",
        },
        { headers },
      );
    }
    return Response.json({ valido: true, codigo: s.code, precos: s.prices, restantes: s.remaining, total: s.maxUses }, { headers });
  } catch (err) {
    console.error("[api/cupom]", err instanceof Error ? err.message : err);
    return Response.json({ valido: false, erro: "Não foi possível conferir o cupom agora." }, { status: 503, headers });
  }
}
