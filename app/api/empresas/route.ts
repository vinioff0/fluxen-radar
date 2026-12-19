import { searchGooglePlaces } from "@/lib/companies/google-places";
import { cityBounds, errorResponse, googleApiKey, parseSegment, resolveCity } from "@/lib/companies/server";
import { isAdminUser } from "@/lib/admin";
import { checkSearch, readUsage } from "@/lib/plans";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * GET /api/empresas?uf=SC&cityCode=4211900&segment=Restaurantes[&pageToken=...]
 * Uma chamada = uma requisição Text Search ao Google (até 20 empresas), restrita ao retângulo do município.
 * Nada do Google é guardado no servidor.
 *
 * Limite do plano: conferido ANTES de chamar o Google. A busca só é registrada (search_usage) se o Google
 * respondeu. "Carregar mais" (pageToken) conta como outra busca.
 */

const SUPABASE_ON = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  try {
    const segment = parseSegment(params.get("segment"));
    const city = await resolveCity(params.get("uf"), params.get("cityCode"));
    const pageToken = params.get("pageToken") || undefined;
    if (pageToken && pageToken.length > 2000) return Response.json({ erro: "pageToken inválido." }, { status: 400 });

    // Sem Supabase no .env.local (desenvolvimento), não há conta nem limite.
    const supabase = SUPABASE_ON ? await supabaseServer() : null;
    if (supabase) {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return Response.json({ erro: "Entre na sua conta para buscar empresas." }, { status: 401 });
      let usage;
      try {
        usage = await readUsage(supabase);
      } catch (err) {
        // Sem conferir o limite, não chama o Google (cada busca custa).
        console.error("[api/empresas] uso do plano:", err instanceof Error ? err.message : err, "— rodou supabase/03-planos.sql?");
        return Response.json({ erro: "Não foi possível conferir seu plano agora. Tente de novo em instantes." }, { status: 503 });
      }
      // Conta de dono (ADMIN_EMAILS): acesso total, sem limite de buscas.
      const check = isAdminUser(auth.user) ? { ok: true as const } : checkSearch(usage);
      if (!check.ok) return Response.json({ erro: check.message, upgrade: check.upgrade, limite: "buscas" }, { status: 402 });
    }

    // Limita a busca ao retângulo do município (dado do IBGE), para não trazer empresas de cidades vizinhas.
    const bounds = await cityBounds(city.cityCode);
    const parsed = await searchGooglePlaces(
      { ...city, segment, pageToken, bounds },
      { apiKey: googleApiKey(), fetchImpl: fetch, signal: AbortSignal.timeout(10_000) },
    );

    if (supabase) {
      const { error } = await supabase.from("search_usage").insert({});
      if (error) console.error("[api/empresas] registro de uso:", error.message);
    }
    return Response.json(parsed, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
