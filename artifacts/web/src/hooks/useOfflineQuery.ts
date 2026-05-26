/**
 * useOfflineQuery — cache-backed async query hook.
 *
 * Behaviour:
 *  1. Immediately serves IndexedDB snapshot (instant render, no flash).
 *  2. Fires the queryFn against the network in parallel.
 *  3. On success → update state + refresh snapshot.
 *  4. On failure (or offline) → keep showing cached data silently; surface
 *     an error only when there is no cached fallback.
 *  5. Re-runs automatically when connectivity changes (isOnline dep).
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { useOffline } from "@/hooks/useOffline";
import { getSnapshot, setSnapshot } from "@/lib/offline-db";

export type OfflineQueryResult<T> = {
  data:     T | null;
  isLoading: boolean;
  /** True when data comes from the local IndexedDB cache, not a live fetch */
  isCached:  boolean;
  /** When the cached snapshot was stored */
  cachedAt:  Date | null;
  error:     Error | null;
  refetch:   () => void;
};

export function useOfflineQuery<T>({
  cacheKey,
  queryFn,
  ttl = 5 * 60 * 1000,
  enabled = true,
}: {
  cacheKey: string;
  queryFn: () => Promise<T>;
  ttl?: number;
  enabled?: boolean;
}): OfflineQueryResult<T> {
  const { isOnline } = useOffline();

  const [data,      setData]      = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCached,  setIsCached]  = useState(false);
  const [cachedAt,  setCachedAt]  = useState<Date | null>(null);
  const [error,     setError]     = useState<Error | null>(null);

  // Stable ref so queryFn changes on each render don't re-trigger the effect
  const queryFnRef = useRef(queryFn);
  queryFnRef.current = queryFn;

  const cacheKeyRef = useRef(cacheKey);
  cacheKeyRef.current = cacheKey;

  const execute = useCallback(async () => {
    const key = cacheKeyRef.current;
    setError(null);

    // Step 1: serve from cache immediately for instant render
    const snap = await getSnapshot<T>(key).catch(() => null);
    if (snap) {
      setData(snap.data);
      setIsCached(true);
      setCachedAt(new Date(snap.timestamp));
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    // Step 2: hit the network for fresh data
    try {
      const result = await queryFnRef.current();
      setData(result);
      setIsCached(false);
      setCachedAt(null);
      await setSnapshot(key, result, ttl).catch(() => {});
    } catch (err) {
      // No cache AND network failed → surface the error
      if (!snap) {
        setError(err instanceof Error ? err : new Error("Failed to load"));
      }
      // If we have cached data, silently eat the error (user still sees data)
    } finally {
      setIsLoading(false);
    }
  }, [ttl]);

  useEffect(() => {
    if (!enabled) return;
    execute();
    // Re-run when connectivity is restored so we get fresh data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, execute, isOnline]);

  return { data, isLoading, isCached, cachedAt, error, refetch: execute };
}
