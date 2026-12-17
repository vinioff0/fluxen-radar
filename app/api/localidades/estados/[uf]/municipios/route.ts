import { fetchMunicipios } from "@/lib/ibge";
import { isUf, type MunicipiosResponse } from "@/lib/localidades";

/** GET /api/localidades/estados/{UF}/municipios — municípios de uma única UF, segundo o IBGE. */
export async function GET(_request: Request, { params }: RouteContext<"/api/localidades/estados/[uf]/municipios">) {
  const uf = (await params).uf.toUpperCase();
  if (!isUf(uf)) {
    return Response.json({ erro: `UF inválida: ${uf}` }, { status: 404 });
  }
  try {
    const body: MunicipiosResponse = { uf, municipios: await fetchMunicipios(uf) };
    return Response.json(body);
  } catch {
    return Response.json({ erro: "Não foi possível consultar os municípios no IBGE agora." }, { status: 502 });
  }
}
