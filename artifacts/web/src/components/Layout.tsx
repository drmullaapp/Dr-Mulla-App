import { Link, useLocation } from "wouter";
import {
  useHealthCheck,
  getHealthCheckQueryKey,
  useGetSiteInfo,
  getGetSiteInfoQueryKey,
} from "@workspace/api-client-react";
import {
  Terminal,
  WifiOff,
  Home,
  Send,
  LayoutDashboard,
  Bot,
  Contrast,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { DrSpringy } from "@/components/DrSpringy";
import { OfflineBanner } from "@/components/OfflineBanner";
import { useOffline } from "@/hooks/useOffline";
import { useEinkMode } from "@/lib/eink";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/",        label: "Home",    Icon: Home            },
  { href: "/contact", label: "Contact", Icon: Send            },
  { href: "/admin",   label: "Admin",   Icon: LayoutDashboard },
] as const;

export function Layout({ children }: { children: React.ReactNode }) {
  const [location]          = useLocation();
  const { isOnline }        = useOffline();
  const { isEink, toggle }  = useEinkMode();

  const { data: health, isLoading: isHealthLoading } = useHealthCheck({
    query: { queryKey: getHealthCheckQueryKey() },
  });
  const { data: info, isLoading: isInfoLoading } = useGetSiteInfo({
    query: { queryKey: getGetSiteInfoQueryKey() },
  });

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col">

      {/* Offline / sync banner — full width, above header */}
      <OfflineBanner />

      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <header className="w-full sticky top-0 z-40 bg-background border-b border-border">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">

          {/* Logo */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="bg-primary/20 p-2 rounded-lg text-primary">
              <Terminal size={18} aria-hidden />
            </div>
            <Link
              href="/"
              className="font-bold text-base tracking-tight hover:text-primary transition-colors"
              data-testid="link-home-logo"
            >
              {isInfoLoading ? <Skeleton className="h-5 w-24" /> : info?.name}
            </Link>
          </div>

          {/* Desktop nav — hidden on phones (bottom nav handles it) */}
          <nav className="hidden sm:flex items-center gap-1" aria-label="Main navigation">
            {NAV_LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  "px-3 py-2 rounded-md text-sm font-medium transition-colors",
                  location === href
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                )}
                data-testid={`link-nav-${label.toLowerCase()}`}
              >
                {label}
              </Link>
            ))}
          </nav>

          {/* Right: status + e-ink toggle */}
          <div className="flex items-center gap-2">
            {/* Connection / health status */}
            <div
              className="flex items-center gap-1.5 text-xs font-mono"
              data-testid="status-health"
              aria-label={isOnline ? "Connected" : "Offline"}
            >
              {!isOnline ? (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400">
                  <WifiOff className="h-3 w-3" aria-hidden />
                  <span className="hidden sm:inline">Offline</span>
                </div>
              ) : isHealthLoading ? (
                <Skeleton className="h-6 w-20" />
              ) : health?.status === "ok" ? (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-500/10 border border-green-500/20 text-green-500">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-green-500" />
                  </span>
                  <span className="hidden sm:inline">Operational</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-red-500">
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-red-500" />
                  <span className="hidden sm:inline">Degraded</span>
                </div>
              )}
            </div>

            {/* E-ink / reduced-motion mode toggle */}
            <button
              onClick={toggle}
              className={cn(
                "flex items-center justify-center h-9 w-9 rounded-md border transition-colors",
                isEink
                  ? "border-primary text-primary bg-primary/10"
                  : "border-border text-muted-foreground hover:text-foreground hover:bg-secondary"
              )}
              aria-label={isEink ? "Disable e-ink mode" : "Enable e-ink mode"}
              aria-pressed={isEink}
              title={isEink ? "E-ink mode: ON" : "E-ink mode: OFF"}
            >
              <Contrast className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      </header>

      {/* ── Page content ────────────────────────────────────────────────────── */}
      {/*   pb-24 on phones clears the fixed bottom nav + safe area             */}
      <main className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex-1 flex flex-col pb-24 sm:pb-8">
        {children}
      </main>

      {/* ── Footer — hidden on phones (bottom nav serves the same purpose) ─── */}
      <footer className="hidden sm:flex w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 border-t border-border text-xs text-muted-foreground flex-wrap justify-between items-center gap-2 font-mono">
        <span>Powered by Groq · Twilio · Supabase</span>
        <span>
          {isInfoLoading ? <Skeleton className="h-4 w-12 inline-block" /> : `v${info?.version}`}
        </span>
      </footer>

      {/* Dr. Springy — global floating AI mascot assistant */}
      <DrSpringy />

      {/* ── Bottom navigation — phones only (sm:hidden) ───────────────────── */}
      <nav
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-background border-t border-border"
        aria-label="Bottom navigation"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="flex items-stretch">
          {NAV_LINKS.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex-1 flex flex-col items-center justify-center py-2 gap-0.5 min-h-[52px]",
                "text-xs font-medium transition-colors select-none",
                location === href
                  ? "text-primary"
                  : "text-muted-foreground active:text-foreground"
              )}
              data-testid={`link-bottom-${label.toLowerCase()}`}
              aria-current={location === href ? "page" : undefined}
            >
              <Icon
                className={cn("h-5 w-5", location === href ? "stroke-[2.5]" : "stroke-2")}
                aria-hidden
              />
              <span>{label}</span>
            </Link>
          ))}

          {/* Chat tab — opens AI assistant */}
          <button
            className="flex-1 flex flex-col items-center justify-center py-2 gap-0.5 min-h-[52px] text-xs font-medium text-muted-foreground active:text-primary select-none transition-colors"
            onClick={() => window.dispatchEvent(new CustomEvent("hcp:open-chat"))}
            aria-label="Open AI chat assistant"
          >
            <Bot className="h-5 w-5 stroke-2" aria-hidden />
            <span>Chat</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
