import {
  useGetSiteInfo,
  getGetSiteInfoQueryKey,
  useGetSiteStats,
  getGetSiteStatsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, Box, Clock } from "lucide-react";
import { useEinkMode } from "@/lib/eink";

function formatUptime(seconds: number): string {
  const days    = Math.floor(seconds / (3600 * 24));
  const hours   = Math.floor((seconds % (3600 * 24)) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  const parts: string[] = [];
  if (days > 0)    parts.push(`${days}d`);
  if (hours > 0)   parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  return parts.length === 0 ? "< 1m" : parts.join(" ");
}

export default function Home() {
  const { isEink } = useEinkMode();

  const { data: info, isLoading: isInfoLoading } = useGetSiteInfo({
    query: { queryKey: getGetSiteInfoQueryKey() },
  });

  const { data: stats, isLoading: isStatsLoading } = useGetSiteStats({
    query: {
      queryKey: getGetSiteStatsQueryKey(),
      // E-ink / reduced-motion: refresh every 60 s to minimise screen redraws.
      // Normal mode: every 5 s for live feel.
      refetchInterval: isEink ? 60_000 : 5_000,
    },
  });

  return (
    <div className="flex flex-col gap-12 sm:gap-16 animate-in fade-in duration-500">
      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <section className="space-y-4 sm:space-y-6 max-w-3xl pt-4 sm:pt-8">
        {isInfoLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 sm:h-14 w-3/4 bg-muted/50" />
            <Skeleton className="h-5 w-full bg-muted/50" />
            <Skeleton className="h-5 w-5/6 bg-muted/50" />
          </div>
        ) : (
          <>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-foreground leading-tight">
              {info?.tagline}
            </h1>
            <p className="text-base sm:text-lg md:text-xl text-muted-foreground leading-relaxed max-w-2xl">
              {info?.description}
            </p>
          </>
        )}
      </section>

      {/* ── Stats ──────────────────────────────────────────────────────────── */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <StatCard
          icon={<Activity className="h-4 w-4 text-primary/70" />}
          title="Uptime"
          isLoading={isStatsLoading}
          testId="stat-uptime"
        >
          <span className="text-2xl sm:text-3xl font-semibold tracking-tight font-mono">
            {formatUptime(stats?.uptime ?? 0)}
          </span>
        </StatCard>

        <StatCard
          icon={<Box className="h-4 w-4 text-primary/70" />}
          title="Requests Served"
          isLoading={isStatsLoading}
          testId="stat-requests"
        >
          <span className="text-2xl sm:text-3xl font-semibold tracking-tight font-mono">
            {(stats?.requestsServed ?? 0).toLocaleString()}
          </span>
        </StatCard>

        <StatCard
          icon={<Clock className="h-4 w-4 text-primary/70" />}
          title="Server Time"
          isLoading={isStatsLoading}
          testId="stat-time"
        >
          <span className="text-lg sm:text-xl font-medium tracking-tight font-mono">
            {new Date(stats?.serverTime ?? "").toLocaleTimeString([], {
              hour:   "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </span>
        </StatCard>
      </section>
    </div>
  );
}

function StatCard({
  icon,
  title,
  isLoading,
  testId,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  isLoading: boolean;
  testId?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm shadow-sm transition-colors hover:border-primary/30 active:border-primary/30">
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-24 mt-1 bg-muted/50" />
        ) : (
          <div className="mt-1" data-testid={testId}>
            {children}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
