import { Database, RefreshCw } from "lucide-react";

interface Props {
  cachedAt:     Date | null;
  isRefreshing?: boolean;
  onRefresh?:   () => void;
  className?:   string;
}

function timeAgo(date: Date): string {
  const secs = Math.floor((Date.now() - date.getTime()) / 1000);
  if (secs < 10)  return "just now";
  if (secs < 60)  return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60)  return `${mins} min${mins !== 1 ? "s" : ""} ago`;
  const hrs  = Math.floor(mins / 60);
  return `${hrs} hour${hrs !== 1 ? "s" : ""} ago`;
}

export function CachedDataBanner({
  cachedAt,
  isRefreshing,
  onRefresh,
  className,
}: Props) {
  if (!cachedAt) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg
        bg-blue-950/60 border border-blue-700/50 text-blue-300 text-xs
        ${className ?? ""}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <Database className="h-3.5 w-3.5 shrink-0 text-blue-400" aria-hidden />
        <span className="truncate">
          Cached data &mdash; last updated{" "}
          <strong className="font-semibold">{timeAgo(cachedAt)}</strong>
        </span>
      </div>

      {onRefresh && (
        <button
          onClick={onRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-1 shrink-0 text-blue-300 hover:text-blue-100
            disabled:opacity-40 transition-colors"
          aria-label="Refresh from server"
        >
          <RefreshCw
            className={`h-3 w-3 ${isRefreshing ? "animate-spin" : ""}`}
            aria-hidden
          />
          <span>{isRefreshing ? "Loading…" : "Refresh"}</span>
        </button>
      )}
    </div>
  );
}
