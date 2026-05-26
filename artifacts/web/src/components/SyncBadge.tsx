import { Clock, AlertTriangle, GitMerge, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SyncStatus } from "@/lib/offline-db";

const CONFIG: Record<
  SyncStatus,
  { icon: typeof Clock; label: string; className: string }
> = {
  pending: {
    icon:      Clock,
    label:     "Pending sync",
    className: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  },
  error: {
    icon:      AlertTriangle,
    label:     "Sync failed",
    className: "bg-red-500/15 text-red-400 border-red-500/30",
  },
  conflict: {
    icon:      GitMerge,
    label:     "Conflict",
    className: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  },
  synced: {
    icon:      CheckCircle2,
    label:     "Synced",
    className: "bg-green-500/15 text-green-400 border-green-500/30",
  },
};

export function SyncBadge({
  status,
  className,
}: {
  status: SyncStatus;
  className?: string;
}) {
  const cfg  = CONFIG[status];
  const Icon = cfg.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border",
        cfg.className,
        className
      )}
      aria-label={cfg.label}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden />
      {cfg.label}
    </span>
  );
}
