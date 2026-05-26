import { useState, useRef, useEffect, useCallback } from "react";
import { MessageSquare, X, Send, Bot, User, Bookmark, WifiOff, Clock } from "lucide-react";
import { aiChat, saveChatHistory } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useOffline } from "@/hooks/useOffline";
import {
  saveMessage,
  getSessionMessages,
  enqueue,
  markMessageSynced,
  type QueueEntry,
} from "@/lib/offline-db";
import { getDeviceId } from "@/lib/device";

type Message = {
  id:       string;
  role:     "user" | "assistant";
  content:  string;
  pending?: boolean;
};

const SESSION_ID = crypto.randomUUID();

export function AiAssistant() {
  const [isOpen,    setIsOpen]    = useState(false);
  const [messages,  setMessages]  = useState<Message[]>([]);
  const [input,     setInput]     = useState("");
  const [saved,     setSaved]     = useState(false);
  const [isAiPending, setAiPending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { isOnline, triggerSync } = useOffline();

  // ── Open via bottom-nav "Chat" tab (custom event) ──────────────────────────
  useEffect(() => {
    const handler = () => setIsOpen(true);
    window.addEventListener("hcp:open-chat", handler);
    return () => window.removeEventListener("hcp:open-chat", handler);
  }, []);

  // ── Load persisted messages on mount ──────────────────────────────────────
  useEffect(() => {
    getSessionMessages(SESSION_ID)
      .then((rows) => {
        if (rows.length) {
          setMessages(
            rows.map((r) => ({
              id:      r.id,
              role:    r.role,
              content: r.content,
              pending: r.pending,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  // ── Auto-scroll ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isAiPending]);

  // ── When we come back online, process any pending ai_chat items ───────────
  useEffect(() => {
    if (!isOnline) return;
    // Check if there are pending AI chat items; if so, we could auto-retry
    // For now, just show a "reconnected" refresh cue
  }, [isOnline]);

  // ── Persist a message ─────────────────────────────────────────────────────
  const persist = useCallback(async (msg: Message) => {
    await saveMessage({
      id:        msg.id,
      sessionId: SESSION_ID,
      role:      msg.role,
      content:   msg.content,
      timestamp: Date.now(),
      pending:   msg.pending ?? false,
    }).catch(() => {});
  }, []);

  // ── Save conversation to server ───────────────────────────────────────────
  const handleSave = async () => {
    if (!messages.length) return;
    const title =
      messages.find((m) => m.role === "user")?.content.substring(0, 40) ?? "Chat";

    if (!isOnline) {
      // Queue the save
      const entry: QueueEntry = {
        id:                crypto.randomUUID(),
        type:              "chat_save",
        url:               "/api/chat/history",
        method:            "POST",
        body:              JSON.stringify({ title, messages }),
        device_id:         getDeviceId(),
        client_updated_at: Date.now(),
        attempts:          0,
        sync_status:       "pending",
        display_label:     `Chat: "${title}"`,
      };
      await enqueue(entry).catch(() => {});
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
      return;
    }

    try {
      await saveChatHistory({ title, messages: messages as any });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch { /* ignore */ }
  };

  // ── Send a message ────────────────────────────────────────────────────────
  const handleSend = async () => {
    const text = input.trim();
    if (!text || isAiPending) return;
    setInput("");

    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: text };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    await persist(userMsg);

    if (!isOnline) {
      // Queue the whole conversation so AI can respond on reconnect
      const entry: QueueEntry = {
        id:                crypto.randomUUID(),
        type:              "ai_chat",
        url:               "/api/ai/chat",
        method:            "POST",
        body:              JSON.stringify({ messages: nextMessages }),
        device_id:         getDeviceId(),
        client_updated_at: Date.now(),
        attempts:          0,
        sync_status:       "pending",
        display_label:     `AI chat: "${text.substring(0, 30)}"`,
      };
      await enqueue(entry).catch(() => {});

      const offlineMsg: Message = {
        id:      crypto.randomUUID(),
        role:    "assistant",
        content: "You're offline. Your message is queued — the AI will respond when you reconnect.",
        pending: true,
      };
      setMessages((m) => [...m, offlineMsg]);
      await persist(offlineMsg);
      return;
    }

    // Online — call AI
    setAiPending(true);
    try {
      const data = await aiChat({ messages: nextMessages as any });
      if (data.message) {
        const aiMsg: Message = {
          id:      crypto.randomUUID(),
          role:    "assistant",
          content: (data.message as any).content ?? "",
          pending: false,
        };
        setMessages((m) => [...m, aiMsg]);
        await persist(aiMsg);
      }
    } catch {
      const errMsg: Message = {
        id:      crypto.randomUUID(),
        role:    "assistant",
        content: "Sorry, I couldn't reach the AI right now. Please try again.",
        pending: false,
      };
      setMessages((m) => [...m, errMsg]);
    } finally {
      setAiPending(false);
    }
  };

  // ── Reconnect: prompt user if they have pending AI messages ───────────────
  const hasPendingMessages = messages.some((m) => m.pending);

  return (
    <>
      {/* FAB — hidden on phones (bottom nav Chat tab handles it) */}
      <Button
        data-testid="button-open-chat"
        onClick={() => setIsOpen(true)}
        className={cn(
          "fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-lg z-50",
          "hidden sm:flex items-center justify-center",
          isOpen && "sm:hidden"
        )}
        aria-label="Open AI assistant"
      >
        <MessageSquare className="h-6 w-6" aria-hidden />
        {!isOnline && (
          <span
            className="absolute top-1 right-1 h-3 w-3 rounded-full bg-amber-500 border-2 border-background"
            aria-label="Offline"
          />
        )}
      </Button>

      {/* Chat panel — fullscreen on phones, floating panel on sm+ */}
      <div
        className={cn(
          "fixed z-50 flex flex-col bg-card border border-border shadow-2xl",
          "inset-0 rounded-none",
          "sm:inset-auto sm:bottom-6 sm:right-6 sm:w-[400px] sm:h-[540px] sm:rounded-xl",
          "md:w-[480px] md:h-[580px]",
          isOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
        role="dialog"
        aria-label="AI Assistant"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-primary" aria-hidden />
            <div>
              <p className="font-semibold text-sm leading-none">AI Assistant</p>
              <p className="text-xs text-muted-foreground font-mono mt-0.5">
                {isOnline ? "Llama 70B · Groq" : "Offline mode"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {!isOnline && (
              <span className="flex items-center gap-1 text-xs text-amber-400 px-2 py-1 rounded bg-amber-500/10 border border-amber-500/20">
                <WifiOff className="h-3 w-3" aria-hidden /> Offline
              </span>
            )}
            {messages.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-9 text-xs px-2 text-muted-foreground hover:text-foreground"
                onClick={handleSave}
                aria-label="Save conversation"
              >
                {saved ? (
                  "Saved ✓"
                ) : (
                  <>
                    <Bookmark className="h-4 w-4 mr-1" aria-hidden />
                    Save
                  </>
                )}
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-full"
              onClick={() => setIsOpen(false)}
              aria-label="Close chat"
            >
              <X className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>

        {/* Reconnect banner when pending messages exist */}
        {isOnline && hasPendingMessages && (
          <div className="px-4 py-2 bg-blue-950/60 border-b border-blue-700/50 text-blue-300 text-xs flex items-center justify-between gap-2">
            <span>You have queued messages</span>
            <button
              onClick={() => triggerSync()}
              className="underline underline-offset-2 hover:text-blue-100"
            >
              Sync now
            </button>
          </div>
        )}

        {/* Messages */}
        <div
          ref={scrollRef}
          className="flex-1 px-4 py-4 overflow-y-auto space-y-4 scroll-touch"
          aria-live="polite"
          aria-label="Chat messages"
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-3 text-muted-foreground">
              <Bot className="h-10 w-10 opacity-20" aria-hidden />
              <p className="text-sm">Ask me anything — works offline too.</p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-3 max-w-[88%]",
                  msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"
                )}
              >
                <div
                  className={cn(
                    "flex-shrink-0 h-9 w-9 rounded-full flex items-center justify-center",
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {msg.role === "user" ? (
                    <User className="h-4 w-4" aria-hidden />
                  ) : msg.pending ? (
                    <Clock className="h-4 w-4" aria-hidden />
                  ) : (
                    <Bot className="h-4 w-4" aria-hidden />
                  )}
                </div>
                <div
                  className={cn(
                    "rounded-xl px-3 py-2.5 text-sm leading-relaxed",
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground font-mono",
                    msg.pending && "opacity-60 italic"
                  )}
                >
                  {msg.content}
                </div>
              </div>
            ))
          )}

          {isAiPending && (
            <div className="flex gap-3 max-w-[80%] mr-auto">
              <div className="flex-shrink-0 h-9 w-9 rounded-full flex items-center justify-center bg-muted text-muted-foreground">
                <Bot className="h-4 w-4" aria-hidden />
              </div>
              <div className="rounded-xl px-4 py-3 bg-muted text-muted-foreground font-mono text-sm">
                Thinking…
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="px-4 py-3 border-t border-border shrink-0">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <Input
              data-testid="input-chat"
              placeholder={
                isOnline
                  ? "Type your message…"
                  : "Type to queue (sends when online)"
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isAiPending}
              className="flex-1 font-mono text-sm h-12 sm:h-11"
              aria-label="Chat message"
            />
            <Button
              type="submit"
              size="icon"
              className="h-12 w-12 sm:h-11 sm:w-11 shrink-0"
              disabled={isAiPending || !input.trim()}
              aria-label="Send message"
            >
              <Send className="h-4 w-4" aria-hidden />
            </Button>
          </form>
        </div>
      </div>
    </>
  );
}
