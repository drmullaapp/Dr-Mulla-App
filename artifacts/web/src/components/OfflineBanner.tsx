import { WifiOff, RefreshCw, CloudOff, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useOffline } from "@/hooks/useOffline";
import { usePendingQueue } from "@/hooks/usePendingQueue";

export function OfflineBanner() {
  const { isOnline, isSyncing, recentlySynced, triggerSync } = useOffline();
  const { counts } = usePendingQueue();

  const showOffline  = !isOnline;
  const showSyncing  = isOnline && isSyncing;
  const showSynced   = isOnline && !isSyncing && recentlySynced > 0 && counts.total === 0;
  const showErrors   = isOnline && !isSyncing && counts.error > 0;
  const showPending  = isOnline && !isSyncing && counts.pending > 0 && counts.error === 0;

  if (!showOffline && !showSyncing && !showSynced && !showErrors && !showPending) {
    return null;
  }

  if (showOffline) {
    return (
      <Banner color="amber">
        <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
        <span>
          You're offline — actions are saved locally and will sync when you reconnect
        </span>
        {counts.total > 0 && <Pill>{counts.total} queued</Pill>}
      </Banner>
    );
  }

  if (showSyncing) {
    return (
      <Banner color="blue">
        <RefreshCw className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
        <span>Syncing {counts.pending} item{counts.pending !== 1 ? "s" : ""}…</span>
      </Banner>
    );
  }

  if (showSynced) {
    return (
      <Banner color="green">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
        <span>
          {recentlySynced} item{recentlySynced !== 1 ? "s" : ""} synced successfully
        </span>
      </Banner>
    );
  }

  if (showErrors) {
    return (
      <Banner color="red">
        <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
        <span>
          {counts.error} item{counts.error !== 1 ? "s" : ""} failed to sync
          {counts.conflict > 0 &&
            `, ${counts.conflict} conflict${counts.conflict !== 1 ? "s" : ""}`}
        </span>
        <BannerButton onClick={triggerSync}>Retry</BannerButton>
      </Banner>
    );
  }

  if (showPending) {
    return (
      <Banner color="blue">
        <CloudOff className="h-4 w-4 shrink-0" aria-hidden />
        <span>
          {counts.pending} item{counts.pending !== 1 ? "s" : ""} pending sync
        </span>
        <BannerButton onClick={triggerSync}>Sync now</BannerButton>
      </Banner>
    );
  }

  return null;
}

// ── Primitives ────────────────────────────────────────────────────────────────

const COLORS = {
  amber: "bg-amber-950 border-amber-700 text-amber-200",
  blue:  "bg-blue-950  border-blue-700  text-blue-200",
  red:   "bg-red-950   border-red-700   text-red-200",
  green: "bg-green-950 border-green-700 text-green-200",
} as const;

function Banner({
  color,
  children,
}: {
  color: keyof typeof COLORS;
  children: React.ReactNode;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`w-full border-b px-4 py-2.5 flex items-center justify-center gap-2.5 text-sm font-medium ${COLORS[color]}`}
    >
      {children}
    </div>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 font-mono">
      {children}
    </span>
  );
}

function BannerButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="text-xs underline underline-offset-2 opacity-80 hover:opacity-100 transition-opacity"
    >
      {children}
    </button>
  );
}
