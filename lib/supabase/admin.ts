import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente do Supabase com a chave secreta: ignora o RLS. SÓ PARA O SERVIDOR.
 * Usado apenas pela cobrança (pagamento e webhook da Stripe), para gravar planos e assinaturas.
 * Nunca importe este arquivo em componente "use client". A chave não tem NEXT_PUBLIC_, então
 * nem chegaria ao navegador, mas o cliente quebraria.
 *
 * SUPABASE_SECRET_KEY: Supabase → Project Settings → API Keys → Secret keys (sb_secret_...).
 * Em projetos antigos, a chave "service_role" funciona no lugar.
 */
let admin: SupabaseClient | null = null;

export function supabaseAdminConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

export function supabaseAdmin(): SupabaseClient {
  if (typeof window !== "undefined") throw new Error("supabaseAdmin só pode ser usado no servidor.");
  if (!admin) {
    admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return admin;
}
