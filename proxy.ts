import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Sessão e proteção das rotas (no Next.js 16, "proxy" é o antigo "middleware").
 * - Renova a sessão do Supabase a cada requisição, gravando os cookies atualizados.
 * - Sem login: /radar, /leads, /planos, /assinar e /trocar levam para /entrar; /api/empresas responde 401 (cada busca custa no Google).
 * - Com login: /entrar leva direto para o Radar.
 * Sem as variáveis do Supabase no .env.local, nada é bloqueado (modo de desenvolvimento).
 */

const PROTECTED_PAGES = ["/radar", "/leads", "/mensagens", "/resultados", "/planos", "/conta", "/assinar", "/trocar", "/admin"];

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let response = NextResponse.next({ request });
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(toSet, headers) {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // getClaims valida o token; não use getSession aqui.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const path = request.nextUrl.pathname;

  /** Redireciona mantendo os cookies de sessão que o Supabase acabou de atualizar. */
  const redirectTo = (to: URL) => {
    const r = NextResponse.redirect(to);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  if (!signedIn && path.startsWith("/api/empresas")) {
    return Response.json({ erro: "Entre na sua conta para buscar empresas." }, { status: 401 });
  }
  if (!signedIn && PROTECTED_PAGES.some((p) => path === p || path.startsWith(`${p}/`))) {
    const to = new URL("/entrar", request.url);
    to.searchParams.set("depois", path + request.nextUrl.search);
    return redirectTo(to);
  }
  if (signedIn && path === "/entrar") {
    return redirectTo(new URL("/radar", request.url));
  }
  return response;
}

export const config = {
  matcher: ["/radar/:path*", "/leads/:path*", "/mensagens/:path*", "/resultados/:path*", "/conta/:path*", "/planos/:path*", "/assinar/:path*", "/trocar/:path*", "/admin/:path*", "/entrar", "/api/empresas/:path*", "/api/abordagem", "/api/modelos/:path*"],
};
