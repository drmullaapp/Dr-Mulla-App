/**
 * usePendingQueue — reads the offline sync queue from IndexedDB (via Dexie).
 *
 * Includes recently-synced entries (sync_status='synced') so the UI can
 * briefly show a green "Synced" badge before they auto-delete.
 *
 * Refreshes automatically when:
 *  - Component mounts
 *  - SW broadcasts SYNC_COMPLETE
 *  - refresh() is called manually
 */

import { useState, useEffect, useCallback } from "react";
import { getQueue, dequeue, type QueueEntry } from "@/lib/offline-db";

export type PendingQueueResult = {
  items:     QueueEntry[];
  isLoading: boolean;
  refresh:   () => Promise<void>;
  dismiss:   (id: string) => Promise<void>;
  counts: {
    pending:  number;
    error:    number;
    conflict: number;
    synced:   number;
    total:    number;   // excludes synced
  };
};

export function usePendingQueue(
  filterType?: QueueEntry["type"]
): PendingQueueResult {
  const [items,     setItems]     = useState<QueueEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const all      = await getQueue();
      const filtered = filterType ? all.filter((i) => i.type === filterType) : all;
      // newest first
      setItems(filtered.sort((a, b) => b.client_updated_at - a.client_updated_at));
    } catch {
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [filterType]);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.data?.type === "SYNC_COMPLETE") refresh();
    };
    navigator.serviceWorker?.addEventListener("message", handler);
    return () => navigator.serviceWorker?.removeEventListener("message", handler);
  }, [refresh]);

  const dismiss = useCallback(async (id: string) => {
    await dequeue(id);
    await refresh();
  }, [refresh]);

  const pending  = items.filter((i) => i.sync_status === "pending").length;
  const error    = items.filter((i) => i.sync_status === "error").length;
  const conflict = items.filter((i) => i.sync_status === "conflict").length;
  const synced   = items.filter((i) => i.sync_status === "synced").length;

  return {
    items,
    isLoading,
    refresh,
    dismiss,
    counts: { pending, error, conflict, synced, total: pending + error + conflict },
  };
}
