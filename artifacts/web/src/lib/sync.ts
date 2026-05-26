/**
 * Sync queue processor — replays queued HTTP requests when back online.
 *
 * Conflict strategy: last-write-wins via client_updated_at timestamp.
 *
 *   pending / error (< MAX_ATTEMPTS)  → replay HTTP request
 *   2xx response                      → mark as 'synced', set synced_at
 *   409 Conflict                      → mark as 'conflict' (server wins)
 *   other 4xx / 5xx                   → mark as 'error', increment attempts
 *   network failure                   → leave as pending, increment attempts
 *   synced (older than SYNCED_TTL)    → auto-delete (cleanup at top of run)
 */

import { db, updateQueueEntry, dequeue, invalidateSnapshot, type QueueEntry } from "./offline-db";

export const MAX_ATTEMPTS = 5;
/** How long to keep successfully-synced entries visible in the UI (ms) */
export const SYNCED_TTL = 30_000;

/** Which cache snapshot keys to invalidate after syncing a given API path */
const INVALIDATION_MAP: Record<string, string[]> = {
  "/api/whatsapp/send": ["whatsapp-threads"],
  "/api/chat/history":  ["chat-history"],
  "/api/ai/chat":       [],
};

export type SyncResult = {
  synced:    number;
  errors:    number;
  conflicts: number;
  skipped:   number;
};

export async function processQueue(): Promise<SyncResult> {
  // ── Step 1: clean up stale synced entries from a previous run ──────────────
  const cutoff = Date.now() - SYNCED_TTL;
  await db.queue
    .where("sync_status").equals("synced")
    .filter((i) => (i.synced_at ?? 0) < cutoff)
    .delete()
    .catch(() => {});

  // ── Step 2: collect items to process ──────────────────────────────────────
  const all = await db.queue.toArray();
  const toProcess = all
    .filter(
      (i) =>
        i.sync_status === "pending" ||
        (i.sync_status === "error" && i.attempts < MAX_ATTEMPTS)
    )
    .sort((a, b) => a.client_updated_at - b.client_updated_at);

  const skipped = all.length - toProcess.length;
  let synced = 0, errors = 0, conflicts = 0;

  // ── Step 3: replay each request ───────────────────────────────────────────
  for (const item of toProcess) {
    let response: Response | undefined;

    try {
      response = await fetch(item.url, {
        method:      item.method,
        credentials: "same-origin",
        headers:     { "Content-Type": "application/json" },
        body:        item.body || undefined,
      });
    } catch {
      // Network still down — leave as pending, increment attempts
      await updateQueueEntry(item.id, { attempts: item.attempts + 1 });
      continue;
    }

    if (response.ok) {
      // Mark as synced (shows green badge briefly, then auto-deleted next run)
      await updateQueueEntry(item.id, {
        sync_status: "synced",
        synced_at:   Date.now(),
      });
      await invalidateRelatedCaches(item);
      synced++;
    } else if (response.status === 409) {
      // Conflict: server has newer updated_at — last-write-wins → server wins
      await updateQueueEntry(item.id, {
        sync_status:   "conflict",
        error_message: "Server has a newer version — your change was not applied.",
      });
      conflicts++;
    } else {
      await updateQueueEntry(item.id, {
        sync_status:   "error",
        attempts:      item.attempts + 1,
        error_message: `HTTP ${response.status} ${response.statusText}`,
      });
      errors++;
    }
  }

  return { synced, errors, conflicts, skipped };
}

/** User-initiated: permanently remove an entry regardless of status */
export async function dismissQueueEntry(id: string): Promise<void> {
  await dequeue(id);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function getPath(url: string): string {
  try {
    return new URL(url, window.location.origin).pathname;
  } catch {
    return url;
  }
}

async function invalidateRelatedCaches(item: QueueEntry): Promise<void> {
  const keys = INVALIDATION_MAP[getPath(item.url)] ?? [];
  await Promise.all(keys.map((k) => invalidateSnapshot(k).catch(() => {})));
}
