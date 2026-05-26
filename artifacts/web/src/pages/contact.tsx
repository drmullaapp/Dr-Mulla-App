import { useState } from "react";
import { sendWhatsapp } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  WifiOff,
  Trash2,
  GitMerge,
} from "lucide-react";
import { useOfflineMutation } from "@/hooks/useOfflineMutation";
import { usePendingQueue } from "@/hooks/usePendingQueue";
import { SyncBadge } from "@/components/SyncBadge";

function timeAgo(ms: number) {
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 60)  return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60)  return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

export default function Contact() {
  const [phone,   setPhone]   = useState("");
  const [message, setMessage] = useState("");

  const { mutate, status, isPending, reset } = useOfflineMutation({
    onlineAction: (vars: { to: string; message: string }) =>
      sendWhatsapp({ to: vars.to, message: vars.message }),
    offlineQueue: (vars) => ({
      type:          "whatsapp_send" as const,
      url:           "/api/whatsapp/send",
      method:        "POST" as const,
      body:          JSON.stringify({ to: vars.to, message: vars.message }),
      display_label: `WhatsApp → ${vars.to}`,
    }),
    onSuccess: () => { setMessage(""); },
    onQueued:  () => { setMessage(""); },
  });

  // Live queue of all WhatsApp sends (pending, error, conflict)
  const { items: queueItems, dismiss } = usePendingQueue("whatsapp_send");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || !message.trim()) return;
    reset();
    mutate({ to: phone, message });
  };

  return (
    <div className="max-w-2xl mx-auto w-full pt-6 space-y-6">
      {/* ── Send form ──────────────────────────────────────────────────── */}
      <Card className="border-border bg-card shadow-sm overflow-hidden">
        <div className="h-1 bg-primary w-full" />
        <CardHeader className="pb-4">
          <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center text-primary mb-3">
            <MessageSquare className="w-6 h-6" aria-hidden />
          </div>
          <CardTitle className="text-xl sm:text-2xl font-bold tracking-tight">
            Send a WhatsApp Message
          </CardTitle>
          <CardDescription className="text-sm mt-1">
            Reach out directly. We'll receive your message and respond to your number.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {/* Status feedback */}
          {status === "success" && (
            <Alert variant="success" data-testid="alert-success">
              <CheckCircle2 className="h-5 w-5 mt-0.5 shrink-0" aria-hidden />
              <p>Message sent! Check your WhatsApp for a reply.</p>
            </Alert>
          )}

          {status === "queued" && (
            <Alert variant="info">
              <WifiOff className="h-5 w-5 mt-0.5 shrink-0" aria-hidden />
              <p>
                You're offline — your message is saved and will be sent automatically
                when you reconnect.
              </p>
            </Alert>
          )}

          {status === "error" && (
            <Alert variant="error" data-testid="alert-error">
              <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" aria-hidden />
              <p>
                Failed to send. Make sure the number includes the country code (e.g.
                +1234567890).
              </p>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-5 mt-2" noValidate>
            <Field label="Phone Number" htmlFor="phone">
              <Input
                id="phone"
                data-testid="input-phone"
                type="tel"
                inputMode="tel"
                placeholder="+1234567890"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={isPending}
                className="font-mono h-12 text-base"
                autoComplete="tel"
                required
              />
            </Field>

            <Field label="Message" htmlFor="message">
              <Textarea
                id="message"
                data-testid="input-message"
                placeholder="How can we help you?"
                className="min-h-[140px] resize-y text-base"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={isPending}
                required
              />
            </Field>

            <Button
              type="submit"
              className="w-full h-12 text-base font-semibold"
              data-testid="button-submit"
              disabled={isPending || !phone.trim() || !message.trim()}
            >
              {isPending ? "Sending…" : "Send Message"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* ── Pending / failed queue ─────────────────────────────────────── */}
      {queueItems.length > 0 && (
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <WifiOff className="h-4 w-4 text-amber-400" aria-hidden />
              Queued Messages
              <span className="ml-auto text-xs font-normal text-muted-foreground font-mono">
                {queueItems.length} item{queueItems.length !== 1 ? "s" : ""}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {queueItems.map((item) => {
              const payload = (() => {
                try { return JSON.parse(item.body) as { to?: string; message?: string }; }
                catch { return {}; }
              })();

              return (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 p-3 rounded-lg bg-muted/30 border border-border/50"
                >
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-medium truncate">
                        {payload.to ?? "Unknown number"}
                      </span>
                      <SyncBadge status={item.sync_status} />
                    </div>
                    {payload.message && (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {payload.message}
                      </p>
                    )}
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span>{timeAgo(item.client_updated_at)}</span>
                      {item.error_message && (
                        <span className="text-red-400 truncate">{item.error_message}</span>
                      )}
                      {item.sync_status === "conflict" && (
                        <span className="flex items-center gap-1 text-orange-400">
                          <GitMerge className="h-3 w-3" aria-hidden />
                          Server has newer data
                        </span>
                      )}
                      {item.attempts > 0 && (
                        <span>{item.attempts} attempt{item.attempts !== 1 ? "s" : ""}</span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => dismiss(item.id)}
                    className="shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 active:text-destructive active:bg-destructive/10 transition-colors"
                    aria-label="Remove from queue"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Shared helpers ─────────────────────────────────────────────────────────────

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </Label>
      {children}
    </div>
  );
}

const ALERT_STYLES = {
  success: "bg-green-500/10 border-green-500/20 text-green-400",
  info:    "bg-blue-500/10  border-blue-500/20  text-blue-400",
  error:   "bg-red-500/10   border-red-500/20   text-red-400",
} as const;

function Alert({
  variant,
  children,
  ...props
}: {
  variant: keyof typeof ALERT_STYLES;
  children: React.ReactNode;
  [k: string]: unknown;
}) {
  return (
    <div
      role="alert"
      className={`mb-5 p-4 border rounded-lg flex items-start gap-3 text-sm font-medium ${ALERT_STYLES[variant]}`}
      {...props}
    >
      {children}
    </div>
  );
}
