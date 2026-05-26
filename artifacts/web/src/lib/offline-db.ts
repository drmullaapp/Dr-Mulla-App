/**
 * Client-side offline store — powered by Dexie.js (IndexedDB).
 *
 * DB name : hcp-offline  (fresh start; previous idb DB is abandoned)
 * Version : 1
 *
 * Stores:
 *   messages — persisted AI chat messages per session
 *   queue    — sync queue for every offline create/update/delete action
 *   cache    — TTL-backed API response snapshots for offline reads
 *
 * Key design:
 *   • sync_status on queue entries:
 *       pending  → not yet sent
 *       error    → tried, failed (retries up to MAX_ATTEMPTS)
 *       conflict → 409 from server; last-write-wins resolved; awaiting dismiss
 *       synced   → successfully sent; auto-deleted after SYNCED_TTL ms
 */

import Dexie, { type Table } from "dexie";

// ── Types ─────────────────────────────────────────────────────────────────────

export type SyncStatus = "pending" | "error" | "conflict" | "synced";

export interface PersistedMessage {
  id:        string;
  sessionId: string;
  role:      "user" | "assistant";
  content:   string;
  timestamp: number;
  pending:   boolean;
}

export interface QueueEntry {
  id:                 string;
  /** Logical type — used for UI grouping and filtering */
  type:               "whatsapp_send" | "chat_save" | "ai_chat" | "record_write";
  /** Full URL to replay */
  url:                string;
  method:             "POST" | "PUT" | "DELETE";
  /** JSON-stringified request body */
  body:               string;
  /** Which device created this entry */
  device_id:          string;
  /** Client-side epoch ms when action was taken */
  client_updated_at:  number;
  attempts:           number;
  sync_status:        SyncStatus;
  error_message?:     string;
  /** Human-readable label shown in the UI */
  display_label:      string;
  /** Set when sync_status becomes 'synced'; used for auto-cleanup */
  synced_at?:         number;
}

interface CacheEntry {
  key:       string;
  data:      unknown;
  timestamp: number;
  ttl:       number;
}

// ── Database ──────────────────────────────────────────────────────────────────

class HcpDatabase extends Dexie {
  messages!: Table<PersistedMessage, string>;
  queue!:    Table<QueueEntry,       string>;
  cache!:    Table<CacheEntry,       string>;

  constructor() {
    super("hcp-offline");
    this.version(1).stores({
      // Only indexed columns are listed after the primary key
      messages: "id, sessionId, timestamp",
      queue:    "id, type, sync_status, client_updated_at",
      cache:    "key, timestamp",
    });
  }
}

/** Singleton DB instance — Dexie opens lazily on first query */
export const db = new HcpDatabase();

// ── Messages ─────────────────────────────────────────────────────────────────

export async function saveMessage(msg: PersistedMessage): Promise<void> {
  await db.messages.put(msg);
}

export async function getSessionMessages(sessionId: string): Promise<PersistedMessage[]> {
  const msgs = await db.messages.where("sessionId").equals(sessionId).toArray();
  return msgs.sort((a, b) => a.timestamp - b.timestamp);
}

export async function markMessageSynced(id: string): Promise<void> {
  await db.messages.update(id, { pending: false });
}

export async function updateMessage(
  id: string,
  patch: Partial<PersistedMessage>
): Promise<void> {
  await db.messages.update(id, patch);
}

// ── Queue ─────────────────────────────────────────────────────────────────────

/** Add or replace a queue entry */
export async function enqueue(entry: QueueEntry): Promise<QueueEntry> {
  await db.queue.put(entry);
  return entry;
}

/**
 * All queue entries (including recently-synced ones that haven't been
 * auto-cleaned yet), newest first.
 */
export async function getQueue(): Promise<QueueEntry[]> {
  const all = await db.queue.orderBy("client_updated_at").reverse().toArray();
  return all;
}

/** Count of entries that still need attention (excludes synced) */
export async function getQueueCount(): Promise<number> {
  return db.queue
    .where("sync_status")
    .anyOf(["pending", "error", "conflict"])
    .count();
}

/** Hard-delete a specific entry (user-initiated dismiss) */
export async function dequeue(id: string): Promise<void> {
  await db.queue.delete(id);
}

export async function updateQueueEntry(
  id: string,
  patch: Partial<QueueEntry>
): Promise<void> {
  await db.queue.update(id, patch);
}

// ── Cache / Snapshots ─────────────────────────────────────────────────────────

export type SnapshotEntry<T> = { data: T; timestamp: number };

export async function setSnapshot(
  key: string,
  data: unknown,
  ttl = 5 * 60 * 1000
): Promise<void> {
  await db.cache.put({ key, data, timestamp: Date.now(), ttl });
}

export async function getSnapshot<T>(
  key: string
): Promise<SnapshotEntry<T> | null> {
  const entry = await db.cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > entry.ttl) {
    await db.cache.delete(key).catch(() => {});
    return null;
  }
  return { data: entry.data as T, timestamp: entry.timestamp };
}

export async function invalidateSnapshot(key: string): Promise<void> {
  await db.cache.delete(key).catch(() => {});
}
