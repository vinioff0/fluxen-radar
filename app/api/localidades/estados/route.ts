import { fetchEstados } from "@/lib/ibge";
import { UFS, type EstadosResponse } from "@/lib/localidades";

/** GET /api/localidades/estados — 26 estados + Distrito Federal, segundo o IBGE. */
export async function GET() {
  let body: EstadosResponse;
  try {
    body = { fonte: "ibge", estados: await fetchEstados() };
  } catch {
    // As 27 UFs não mudam: se o IBGE falhar, a lista fixa mantém a seleção de estado funcionando.
    body = { fonte: "reserva", estados: UFS };
  }
  return Response.json(body);
}
