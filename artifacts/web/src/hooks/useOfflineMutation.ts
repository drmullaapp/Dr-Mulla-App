/**
 * useOfflineMutation — queue-backed mutation hook.
 *
 * When online   → calls onlineAction directly; onSuccess fires on 2xx.
 * When offline  → stores the HTTP payload in IndexedDB queue; onQueued fires.
 * Network error → falls back to queue automatically (treats as offline).
 *
 * Conflict handling: last-write-wins — the server's updated_at takes
 * precedence. The sync processor marks conflicts; the user can dismiss them.
 */

import { useState, useCallback } from "react";
import { useOffline } from "@/hooks/useOffline";
import { enqueue, type QueueEntry } from "@/lib/offline-db";
import { getDeviceId } from "@/lib/device";

export type MutationStatus = "idle" | "pending" | "success" | "queued" | "error";

export type QueueConfig = {
  type:          QueueEntry["type"];
  url:           string;
  method:        "POST" | "PUT" | "DELETE";
  body:          string;
  display_label: string;
};

export function useOfflineMutation<TData, TVariables>({
  onlineAction,
  offlineQueue,
  onSuccess,
  onQueued,
  onError,
}: {
  onlineAction:  (vars: TVariables) => Promise<TData>;
  offlineQueue:  (vars: TVariables) => QueueConfig;
  onSuccess?:    (data: TData, vars: TVariables) => void;
  onQueued?:     (entry: QueueEntry, vars: TVariables) => void;
  onError?:      (err: Error, vars: TVariables) => void;
}) {
  const { isOnline } = useOffline();
  const [status,    setStatus]    = useState<MutationStatus>("idle");
  const [isPending, setIsPending] = useState(false);

  const addToQueue = useCallback(async (vars: TVariables): Promise<QueueEntry> => {
    const cfg = offlineQueue(vars);
    const entry: QueueEntry = {
      id:                crypto.randomUUID(),
      type:              cfg.type,
      url:               cfg.url,
      method:            cfg.method,
      body:              cfg.body,
      device_id:         getDeviceId(),
      client_updated_at: Date.now(),
      attempts:          0,
      sync_status:       "pending",
      display_label:     cfg.display_label,
    };
    await enqueue(entry);
    return entry;
  }, [offlineQueue]);

  const mutate = useCallback(async (vars: TVariables) => {
    setIsPending(true);
    setStatus("pending");

    // Immediately queue if offline
    if (!isOnline || !navigator.onLine) {
      try {
        const entry = await addToQueue(vars);
        setStatus("queued");
        onQueued?.(entry, vars);
      } catch (err) {
        setStatus("error");
        onError?.(err instanceof Error ? err : new Error("Queue write failed"), vars);
      } finally {
        setIsPending(false);
      }
      return;
    }

    // Online — try network; fall back to queue on network failure
    try {
      const data = await onlineAction(vars);
      setStatus("success");
      onSuccess?.(data, vars);
    } catch (err) {
      const isNetworkError =
        err instanceof TypeError ||
        (err instanceof Error &&
          (err.message.toLowerCase().includes("failed to fetch") ||
            err.message.toLowerCase().includes("networkerror")));

      if (isNetworkError) {
        try {
          const entry = await addToQueue(vars);
          setStatus("queued");
          onQueued?.(entry, vars);
        } catch (qErr) {
          setStatus("error");
          onError?.(qErr instanceof Error ? qErr : new Error("Queue failed"), vars);
        }
      } else {
        setStatus("error");
        onError?.(err instanceof Error ? err : new Error("Request failed"), vars);
      }
    } finally {
      setIsPending(false);
    }
  }, [isOnline, onlineAction, addToQueue, onSuccess, onQueued, onError]);

  const reset = useCallback(() => setStatus("idle"), []);

  return { mutate, status, isPending, reset };
}
