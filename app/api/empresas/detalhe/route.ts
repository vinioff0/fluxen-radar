import { fetchGooglePlace, isPlaceId } from "@/lib/companies/google-places";
import { BadRequest, errorResponse, googleApiKey, parseSegment, resolveCity } from "@/lib/companies/server";

/**
 * GET /api/empresas/detalhe?placeId=...&segment=...&uf=..&cityCode=...
 * Dados atuais de uma empresa salva como lead. Os termos do Google só permitem guardar o place_id,
 * então nome, telefone etc. são consultados de novo quando o lead é exibido.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  try {
    const placeId = params.get("placeId") ?? "";
    if (!isPlaceId(placeId)) throw new BadRequest("placeId inválido.");
    const segment = parseSegment(params.get("segment"));
    const city = await resolveCity(params.get("uf"), params.get("cityCode"));

    const result = await fetchGooglePlace(placeId, segment, city, {
      apiKey: googleApiKey(),
      fetchImpl: fetch,
      signal: AbortSignal.timeout(10_000),
    });
    if (!result) return Response.json({ erro: "Empresa não encontrada no Google." }, { status: 404 });
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
