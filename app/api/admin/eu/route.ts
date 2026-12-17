import { isAdminUser } from "@/lib/admin";
import { supabaseServer } from "@/lib/supabase/server";

/** GET /api/admin/eu: { admin: true } só para a conta de dono (usado para mostrar o menu "Administração"). */
export async function GET() {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  return Response.json({ admin: isAdminUser(data.user) }, { headers: { "Cache-Control": "no-store" } });
}
