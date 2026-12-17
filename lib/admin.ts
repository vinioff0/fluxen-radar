import type { User } from "@supabase/supabase-js";
import { supabaseAdminConfigured } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Conta de dono (administração do SaaS). SÓ PARA O SERVIDOR.
 *
 * ADMIN_EMAILS: e-mails dos donos, separados por vírgula (ex.: "voce@gmail.com,socio@gmail.com").
 * Fica só no servidor (sem NEXT_PUBLIC_) e no painel da Vercel: ninguém vira dono pelo navegador.
 * Cada rota de administração confere o e-mail da sessão de novo, a cada chamada.
 */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAdminUser(user: Pick<User, "email" | "email_confirmed_at"> | null | undefined) {
  const email = user?.email?.toLowerCase();
  // E-mail confirmado: evita que alguém crie conta com o e-mail do dono antes dele confirmar.
  return Boolean(email && user?.email_confirmed_at && adminEmails().includes(email));
}

/** Usuário dono da sessão atual, ou a resposta de erro pronta (401/403/503). */
export async function requireAdmin(): Promise<{ user: User } | { error: Response }> {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: Response.json({ erro: "Entre na sua conta." }, { status: 401 }) };
  if (!isAdminUser(data.user)) return { error: Response.json({ erro: "Área só para o dono do Radar." }, { status: 403 }) };
  if (!supabaseAdminConfigured()) {
    return { error: Response.json({ erro: "Falta a chave SUPABASE_SECRET_KEY no servidor." }, { status: 503 }) };
  }
  return { user: data.user };
}
