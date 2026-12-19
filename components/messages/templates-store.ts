"use client";

import { useSyncExternalStore } from "react";
import { isChannel, type MessageTemplate } from "@/lib/message-templates";
import { isOfferKind } from "@/lib/offers";
import { templateLimitMessage } from "@/lib/plans";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";

/**
 * Modelos de mensagem da pessoa (tabela message_templates, com RLS: cada um vê só os seus).
 * O limite do plano grátis (2 modelos) é conferido no banco; aqui só traduzimos o erro.
 */

type State =
  | { status: "idle" | "loading" }
  /** sem Supabase ou sem a tabela: a página funciona só com a biblioteca */
  | { status: "off" }
  | { status: "ready"; items: MessageTemplate[] };

let state: State = { status: "idle" };
const SERVER_STATE: State = { status: "idle" };
const listeners = new Set<() => void>();

function setState(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

type Row = { id: string; name: string; channel: string; offer: string; body: string; is_default: boolean };

function fromRow(r: Row): MessageTemplate {
  return {
    id: r.id,
    name: r.name,
    channel: isChannel(r.channel) ? r.channel : "whatsapp",
    offer: isOfferKind(r.offer) ? r.offer : "outro",
    body: r.body,
    isDefault: r.is_default,
  };
}

async function load() {
  if (!supabaseConfigured) return setState({ status: "off" });
  const { data, error } = await supabase()
    .from("message_templates")
    .select("id, name, channel, offer, body, is_default")
    .order("created_at", { ascending: true });
  if (error) {
    console.error("[modelos] falha ao carregar:", error.message, "— rodou supabase/08-mensagens.sql?");
    return setState({ status: "off" });
  }
  setState({ status: "ready", items: (data as Row[]).map(fromRow) });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (state.status === "idle") {
    setState({ status: "loading" });
    queueMicrotask(() => void load());
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useTemplates() {
  return useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
}

export type SaveResult = { ok: true; template: MessageTemplate } | { ok: false; error: string; limit?: boolean };

function errorOf(message: string): { error: string; limit?: boolean } {
  if (message.includes("limite_modelos")) return { error: templateLimitMessage(), limit: true };
  return { error: "Não foi possível salvar o modelo agora. Tente de novo." };
}

/** Cria (sem id) ou atualiza (com id) um modelo da pessoa. */
export async function saveTemplate(t: Omit<MessageTemplate, "id" | "isDefault" | "library"> & { id?: string }): Promise<SaveResult> {
  if (state.status !== "ready") return { ok: false, error: "Os modelos ainda não carregaram." };
  const values = { name: t.name.trim().slice(0, 80) || "Meu modelo", channel: t.channel, offer: t.offer, body: t.body.slice(0, 2000) };
  const query = t.id
    ? supabase().from("message_templates").update(values).eq("id", t.id)
    : supabase().from("message_templates").insert(values);
  const { data, error } = await query.select("id, name, channel, offer, body, is_default").single();
  if (error) return { ok: false, ...errorOf(error.message) };
  const saved = fromRow(data as Row);
  const items = state.status === "ready" ? state.items : [];
  setState({ status: "ready", items: t.id ? items.map((x) => (x.id === saved.id ? saved : x)) : [...items, saved] });
  return { ok: true, template: saved };
}

export async function deleteTemplate(id: string): Promise<boolean> {
  if (state.status !== "ready") return false;
  const { error } = await supabase().from("message_templates").delete().eq("id", id);
  if (error) return false;
  setState({ status: "ready", items: state.items.filter((x) => x.id !== id) });
  return true;
}

/** Marca um modelo como o padrão do seu tipo de oferta (o que a ficha da empresa usa primeiro). */
export async function setDefaultTemplate(id: string): Promise<boolean> {
  if (state.status !== "ready") return false;
  const target = state.items.find((x) => x.id === id);
  if (!target) return false;
  const db = supabase();
  const { error: e1 } = await db.from("message_templates").update({ is_default: false }).eq("offer", target.offer).eq("is_default", true);
  if (e1) return false;
  const { error: e2 } = await db.from("message_templates").update({ is_default: true }).eq("id", id);
  if (e2) return false;
  setState({
    status: "ready",
    items: state.items.map((x) => (x.offer === target.offer ? { ...x, isDefault: x.id === id } : x)),
  });
  return true;
}
