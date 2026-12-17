import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * GET /auth/callback?code=...&depois=/radar
 * Destino dos links do Supabase (confirmação de e-mail, nova senha) e da volta do Google:
 * troca o código pela sessão e segue para a página pedida.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const after = url.searchParams.get("depois") ?? "/radar";
  // Só caminhos internos (evita redirecionar para outro site).
  const safeAfter = after.startsWith("/") && !after.startsWith("//") ? after : "/radar";

  if (code) {
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeAfter, url.origin));
  }

  const failed = new URL("/entrar", url.origin);
  if (safeAfter === "/redefinir-senha") {
    failed.searchParams.set("modo", "recuperar");
    failed.searchParams.set("erro", "link");
  } else {
    // O Google (ou o usuário cancelando) volta com ?error=...
    failed.searchParams.set("erro", url.searchParams.has("error") ? "google" : "link");
  }
  return NextResponse.redirect(failed);
}
