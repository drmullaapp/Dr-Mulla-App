/**
 * Supabase Service
 *
 * All database operations go through this module.
 * Never call createClient directly in routes or other services.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "../config";

export type { SupabaseClient };

export function getSupabaseClient(): SupabaseClient {
  return createClient(config.supabase.url, config.supabase.serviceRoleKey);
}

// ─── Chat Conversations ───────────────────────────────────────────────────────

export type ChatMessage = { role: "user" | "assistant"; content: string };

export type ConversationRow = {
  id: string;
  title: string | null;
  messages: ChatMessage[];
  created_at: string;
};

export async function getConversations(limit = 50): Promise<ConversationRow[]> {
  const db = getSupabaseClient();
  const { data, error } = await db
    .from("chat_conversations")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as ConversationRow[];
}

export async function saveConversation(
  messages: ChatMessage[],
  title?: string
): Promise<ConversationRow> {
  const db = getSupabaseClient();
  const { data, error } = await db
    .from("chat_conversations")
    .insert({ messages, title: title ?? null })
    .select()
    .single();

  if (error) throw error;
  return data as ConversationRow;
}

// ─── WhatsApp Threads ─────────────────────────────────────────────────────────

export type ThreadMessage = { role: "user" | "assistant"; content: string };

export async function getThread(phone: string): Promise<ThreadMessage[]> {
  try {
    const db = getSupabaseClient();
    const { data } = await db
      .from("whatsapp_threads")
      .select("messages")
      .eq("phone", phone)
      .single();

    return (data?.messages as ThreadMessage[]) ?? [];
  } catch {
    return [];
  }
}

export async function saveThread(
  phone: string,
  messages: ThreadMessage[]
): Promise<void> {
  try {
    const db = getSupabaseClient();
    await db.from("whatsapp_threads").upsert(
      { phone, messages, updated_at: new Date().toISOString() },
      { onConflict: "phone" }
    );
  } catch {
    // non-fatal — message is still delivered even if history save fails
  }
}

export async function getAllThreads(): Promise<
  { phone: string; messages: ThreadMessage[]; updated_at: string }[]
> {
  const db = getSupabaseClient();
  const { data, error } = await db
    .from("whatsapp_threads")
    .select("phone, messages, updated_at")
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as {
    phone: string;
    messages: ThreadMessage[];
    updated_at: string;
  }[];
}
