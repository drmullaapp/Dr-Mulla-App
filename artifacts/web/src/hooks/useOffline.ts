/**
 * useOffline — global connectivity + sync-queue state.
 *
 * - Tracks online/offline via window events.
 * - Auto-triggers processQueue() on reconnect.
 * - Exposes queueCount (excludes synced items) so banners stay accurate.
 * - Exposes recentlySynced for a brief "X items synced" confirmation banner.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { getQueueCount } from "@/lib/offline-db";
import { processQueue, type SyncResult } from "@/lib/sync";

export type OfflineState = {
  isOnline:       boolean;
  queueCount:     number;
  isSyncing:      boolean;
  /** Non-zero for ~10 s after a successful sync round; resets to 0 after. */
  recentlySynced: number;
  /** Manually kick off a sync round */
  triggerSync:    () => Promise<void>;
};

export function useOffline(): OfflineState {
  const [isOnline,       setIsOnline]       = useState(() => navigator.onLine);
  const [queueCount,     setQueueCount]     = useState(0);
  const [isSyncing,      setIsSyncing]      = useState(false);
  const [recentlySynced, setRecentlySynced] = useState(0);
  const inProgress = useRef(false);
  const recentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshCount = useCallback(async () => {
    try {
      setQueueCount(await getQueueCount());
    } catch { /* DB not yet ready */ }
  }, []);

  const handleSyncResult = useCallback((result: SyncResult) => {
    if (result.synced > 0) {
      setRecentlySynced(result.synced);
      if (recentTimer.current) clearTimeout(recentTimer.current);
      recentTimer.current = setTimeout(() => setRecentlySynced(0), 10_000);
    }
  }, []);

  const triggerSync = useCallback(async () => {
    if (!navigator.onLine || inProgress.current) return;
    inProgress.current = true;
    setIsSyncing(true);
    try {
      const result = await processQueue();
      handleSyncResult(result);
    } finally {
      inProgress.current = false;
      setIsSyncing(false);
      await refreshCount();
    }
  }, [refreshCount, handleSyncResult]);

  useEffect(() => {
    const onOnline  = () => { setIsOnline(true);  triggerSync(); };
    const onOffline = () => { setIsOnline(false); };

    window.addEventListener("online",  onOnline);
    window.addEventListener("offline", onOffline);

    const onSwMsg = (e: MessageEvent) => {
      if (e.data?.type === "SYNC_COMPLETE") refreshCount();
    };
    navigator.serviceWorker?.addEventListener("message", onSwMsg);

    refreshCount();

    return () => {
      window.removeEventListener("online",  onOnline);
      window.removeEventListener("offline", onOffline);
      navigator.serviceWorker?.removeEventListener("message", onSwMsg);
      if (recentTimer.current) clearTimeout(recentTimer.current);
    };
  }, [triggerSync, refreshCount]);

  return { isOnline, queueCount, isSyncing, recentlySynced, triggerSync };
}
