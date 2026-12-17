"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Cliente Supabase do navegador. Usa só a chave publicável: o que cada usuário pode ler ou
 * gravar é decidido pelas regras de segurança (RLS) do banco, em supabase/schema.sql.
 */

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const supabaseConfigured = Boolean(URL && KEY);

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!supabaseConfigured) throw new Error("Supabase não configurado: confira o .env.local.");
  client ??= createBrowserClient(URL, KEY);
  return client;
}
