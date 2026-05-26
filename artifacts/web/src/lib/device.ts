/**
 * Stable device identifier — persisted in localStorage.
 * Used to tag queued actions for conflict detection (last-write-wins).
 */

const KEY = "hcp:device_id";
let _cached: string | null = null;

export function getDeviceId(): string {
  if (_cached) return _cached;
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  _cached = id;
  return id;
}
