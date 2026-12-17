"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";

/** Usuário logado (null enquanto carrega ou sem login). Acompanha entradas e saídas. */
export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    if (!supabaseConfigured) return;
    const auth = supabase().auth;
    let alive = true;
    auth.getUser().then(({ data }) => alive && setUser(data.user));
    const { data } = auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return user;
}

export async function signOut() {
  if (supabaseConfigured) await supabase().auth.signOut();
  // Recarga completa de propósito: limpa da memória os leads e empresas da conta que saiu.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/entrar");
}
