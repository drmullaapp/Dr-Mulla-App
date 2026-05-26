import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import {
  X,
  Send,
  Maximize2,
  Minimize2,
  Mic,
  MicOff,
  Bookmark,
  WifiOff,
  Clock,
  Volume2,
  VolumeX,
} from "lucide-react";
import { aiChat, saveChatHistory } from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useOffline } from "@/hooks/useOffline";
import {
  saveMessage,
  getSessionMessages,
  enqueue,
  type QueueEntry,
} from "@/lib/offline-db";
import { getDeviceId } from "@/lib/device";

// ── Minimal Web Speech API types (not yet in standard TS DOM lib) ─────────────
interface SpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: { readonly transcript: string; readonly confidence: number };
}
interface SpeechRecognitionResultList {
  readonly length: number;
  [index: number]: SpeechRecognitionResult;
}
interface SpeechRecognitionEvt extends Event {
  readonly results: SpeechRecognitionResultList;
}
interface SpeechRec extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: ((ev: Event) => unknown) | null;
  onend: ((ev: Event) => unknown) | null;
  onresult: ((ev: SpeechRecognitionEvt) => unknown) | null;
  onerror: ((ev: Event) => unknown) | null;
  start(): void;
  abort(): void;
}
type SpeechRecCtor = new () => SpeechRec;
type WindowWithSpeech = Window & {
  SpeechRecognition?: SpeechRecCtor;
  webkitSpeechRecognition?: SpeechRecCtor;
};

// ── Types ─────────────────────────────────────────────────────────────────────
type Mode = "idle" | "bubble" | "expanded";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  pending?: boolean;
};

// ── Page context ──────────────────────────────────────────────────────────────
const PAGE_CONTEXT: Record<string, string> = {
  "/":
    "The user is on the Home/Dashboard page showing system health, stats, and quick actions.",
  "/contact":
    "The user is on the Contact page showing WhatsApp patient messaging threads. They can view and send messages.",
  "/admin":
    "The user is on the Admin dashboard showing system status, WhatsApp threads, chat history, queue monitoring, and audit logs.",
};

function getPageContext(path: string): string {
  return (
    PAGE_CONTEXT[path] ??
    `The user is on the ${path.replace("/", "").replace(/-/g, " ") || "home"} page of the HCP healthcare platform.`
  );
}

function pageLabel(path: string): string {
  if (path === "/") return "Home";
  return path.replace("/", "").replace(/-/g, " ");
}

// ── Position helpers ──────────────────────────────────────────────────────────
const POS_KEY = "dr-springy-pos";

function loadPos(): { x: number; y: number } | null {
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as { x: number; y: number };
    if (typeof p.x === "number" && typeof p.y === "number") return p;
  } catch {}
  return null;
}

function savePos(x: number, y: number) {
  try {
    localStorage.setItem(POS_KEY, JSON.stringify({ x, y }));
  } catch {}
}

function defaultPos(): { x: number; y: number } {
  if (typeof window === "undefined") return { x: 24, y: 400 };
  return {
    x: Math.max(8, window.innerWidth - 104),
    y: Math.max(64, window.innerHeight - 164),
  };
}

function clamp(x: number, y: number): { x: number; y: number } {
  if (typeof window === "undefined") return { x, y };
  return {
    x: Math.max(8, Math.min(window.innerWidth - 88, x)),
    y: Math.max(60, Math.min(window.innerHeight - 88, y)),
  };
}

// ── Speech recognition ────────────────────────────────────────────────────────
const SpeechAPI: SpeechRecCtor | null =
  typeof window !== "undefined"
    ? ((window as WindowWithSpeech).SpeechRecognition ??
        (window as WindowWithSpeech).webkitSpeechRecognition ??
        null)
    : null;

// ── Session ───────────────────────────────────────────────────────────────────
const SESSION_ID = crypto.randomUUID();

// ── Component ─────────────────────────────────────────────────────────────────
export function DrSpringy() {
  const [location] = useLocation();
  const { isOnline, triggerSync } = useOffline();

  // UI state
  const [mode, setMode] = useState<Mode>("idle");
  const [pos, setPos] = useState<{ x: number; y: number }>(
    () => loadPos() ?? defaultPos()
  );

  // Character scene
  const [scene, setScene] = useState<"desk_idle" | "desk_busy" | "sleeping">("desk_idle");

  // Chat state
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isAiPending, setAiPending] = useState(false);
  const [saved, setSaved] = useState(false);

  // Voice state
  const voiceSupported = SpeechAPI !== null;
  const [isListening, setIsListening] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const recognitionRef = useRef<SpeechRec | null>(null);
  const transcriptRef = useRef("");

  // Drag state
  const dragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const hasMoved = useRef(false);
  const posRef = useRef(pos);

  // Scroll ref for expanded messages
  const scrollRef = useRef<HTMLDivElement>(null);

  // Refs so voice callbacks can read latest state
  const messagesRef = useRef(messages);
  const isOnlineRef = useRef(isOnline);
  const locationRef = useRef(location);

  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => { isOnlineRef.current = isOnline; }, [isOnline]);
  useEffect(() => { locationRef.current = location; }, [location]);
  useEffect(() => { posRef.current = pos; }, [pos]);

  // ── Scene management ──────────────────────────────────────────────────────
  // Busy when AI is processing; sleeping randomly when idle; desk otherwise
  const sleepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleIdleBehaviour = useCallback(() => {
    if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    // Random delay between 25s and 55s before possibly falling asleep
    const delay = 25_000 + Math.random() * 30_000;
    sleepTimerRef.current = setTimeout(() => {
      setScene((current) => {
        // Only sleep if still idle (not busy)
        if (current === "desk_idle") return "sleeping";
        return current;
      });
      // Wake up after 20-40 seconds
      sleepTimerRef.current = setTimeout(() => {
        setScene("desk_idle");
        scheduleIdleBehaviour();
      }, 20_000 + Math.random() * 20_000);
    }, delay);
  }, []);

  useEffect(() => {
    if (isAiPending) {
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
      setScene("desk_busy");
    } else if (mode === "idle") {
      setScene("desk_idle");
      scheduleIdleBehaviour();
    } else {
      setScene("desk_idle");
    }
    return () => {
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
    };
  }, [isAiPending, mode, scheduleIdleBehaviour]);

  // ── Load saved position ───────────────────────────────────────────────────
  useEffect(() => {
    const saved = loadPos();
    if (saved) setPos(clamp(saved.x, saved.y));
  }, []);

  // ── Listen for hcp:open-chat (bottom nav Chat tab) ────────────────────────
  useEffect(() => {
    const handler = () =>
      setMode((m) => (m === "idle" ? "bubble" : m));
    window.addEventListener("hcp:open-chat", handler);
    return () => window.removeEventListener("hcp:open-chat", handler);
  }, []);

  // ── Load persisted messages ───────────────────────────────────────────────
  useEffect(() => {
    getSessionMessages(SESSION_ID)
      .then((rows) => {
        if (rows.length) {
          setMessages(
            rows.map((r) => ({
              id: r.id,
              role: r.role,
              content: r.content,
              pending: r.pending,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  // ── Auto-scroll expanded chat ─────────────────────────────────────────────
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isAiPending, mode]);

  // ── Stop voice when closing ───────────────────────────────────────────────
  useEffect(() => {
    if (mode === "idle") stopListening();
  }, [mode]);

  // ── Reposition on window resize ───────────────────────────────────────────
  useEffect(() => {
    const onResize = () => {
      setPos((p) => clamp(p.x, p.y));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // ── Persist a message to IndexedDB ───────────────────────────────────────
  async function persist(msg: Message) {
    await saveMessage({
      id: msg.id,
      sessionId: SESSION_ID,
      role: msg.role,
      content: msg.content,
      timestamp: Date.now(),
      pending: msg.pending ?? false,
    }).catch(() => {});
  }

  // ── Build messages with system context ────────────────────────────────────
  function withContext(msgs: Message[]) {
    return [
      {
        role: "system" as const,
        content: `You are Dr. Springy, a friendly, professional AI medical assistant for a healthcare communication platform. Keep responses concise and helpful — 2–3 sentences unless the user asks for detail. ${getPageContext(locationRef.current)}`,
      },
      ...msgs,
    ];
  }

  // ── Send a message (text or from voice) ──────────────────────────────────
  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isAiPending) return;
    setInput("");

    const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: trimmed };
    const next = [...messagesRef.current, userMsg];
    setMessages(next);
    await persist(userMsg);

    if (!isOnlineRef.current) {
      const entry: QueueEntry = {
        id: crypto.randomUUID(),
        type: "ai_chat",
        url: "/api/ai/chat",
        method: "POST",
        body: JSON.stringify({ messages: withContext(next) }),
        device_id: getDeviceId(),
        client_updated_at: Date.now(),
        attempts: 0,
        sync_status: "pending",
        display_label: `AI chat: "${trimmed.substring(0, 30)}"`,
      };
      await enqueue(entry).catch(() => {});
      const offlineMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "You're offline. Your message is queued — I'll respond when you reconnect.",
        pending: true,
      };
      setMessages((m) => [...m, offlineMsg]);
      await persist(offlineMsg);
      return;
    }

    setAiPending(true);
    try {
      const data = await aiChat({ messages: withContext(next) as never });
      if (data.message) {
        const aiMsg: Message = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: (data.message as { content?: string }).content ?? "",
        };
        setMessages((m) => [...m, aiMsg]);
        await persist(aiMsg);
      }
    } catch {
      const errMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "Sorry, I couldn't reach the AI right now. Please try again.",
      };
      setMessages((m) => [...m, errMsg]);
    } finally {
      setAiPending(false);
    }
  }

  // ── Save conversation ─────────────────────────────────────────────────────
  async function handleSave() {
    if (!messages.length) return;
    const title = messages.find((m) => m.role === "user")?.content.substring(0, 40) ?? "Chat";
    if (!isOnline) {
      const entry: QueueEntry = {
        id: crypto.randomUUID(),
        type: "chat_save",
        url: "/api/chat/history",
        method: "POST",
        body: JSON.stringify({ title, messages }),
        device_id: getDeviceId(),
        client_updated_at: Date.now(),
        attempts: 0,
        sync_status: "pending",
        display_label: `Chat: "${title}"`,
      };
      await enqueue(entry).catch(() => {});
    } else {
      try {
        await saveChatHistory({ title, messages: messages as never });
      } catch {}
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  // ── Voice ─────────────────────────────────────────────────────────────────
  function stopListening() {
    if (recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
    }
    setIsListening(false);
  }

  function startListening() {
    if (!SpeechAPI || isMuted) return;
    stopListening();
    transcriptRef.current = "";

    const r = new SpeechAPI();
    r.lang = "en-US";
    r.interimResults = true;
    r.maxAlternatives = 1;
    recognitionRef.current = r;

    r.onstart = () => setIsListening(true);

    r.onresult = (event: SpeechRecognitionEvt) => {
      let t = "";
      for (let i = 0; i < event.results.length; i++) {
        t += event.results[i][0].transcript;
      }
      transcriptRef.current = t;
      setInput(t);
    };

    r.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
      const transcript = transcriptRef.current.trim();
      transcriptRef.current = "";
      if (transcript) {
        setInput("");
        sendMessage(transcript);
      }
    };

    r.onerror = () => {
      setIsListening(false);
      recognitionRef.current = null;
    };

    r.start();
  }

  function handleVoiceTap() {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }

  // ── Drag ──────────────────────────────────────────────────────────────────
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("[data-no-drag]")) return;
    dragging.current = true;
    hasMoved.current = false;
    dragOffset.current = {
      x: e.clientX - posRef.current.x,
      y: e.clientY - posRef.current.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging.current) return;
    const nx = e.clientX - dragOffset.current.x;
    const ny = e.clientY - dragOffset.current.y;
    if (
      Math.abs(nx - posRef.current.x) > 4 ||
      Math.abs(ny - posRef.current.y) > 4
    ) {
      hasMoved.current = true;
    }
    const clamped = clamp(nx, ny);
    setPos(clamped);
  }

  function onPointerUp() {
    if (!dragging.current) return;
    dragging.current = false;
    savePos(posRef.current.x, posRef.current.y);
    if (!hasMoved.current) toggleMode();
  }

  function toggleMode() {
    setMode((m) => {
      if (m === "idle") return "bubble";
      if (m === "bubble") return "idle";
      return m;
    });
  }

  // ── Derived ───────────────────────────────────────────────────────────────
  const lastAiMsg = [...messages].reverse().find((m) => m.role === "assistant");
  const hasPending = messages.some((m) => m.pending);

  // Flip panel alignment when mascot is near left edge
  const panelRight = pos.x > (typeof window !== "undefined" ? window.innerWidth / 2 : 400);
  const panelAlignClass = panelRight ? "right-0" : "left-0";

  return (
    <div
      className="fixed z-50 select-none"
      style={{ left: pos.x, top: pos.y, touchAction: "none" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >

      {/* ── Quick speech bubble ──────────────────────────────────────────── */}
      {mode === "bubble" && (
        <div
          data-no-drag
          className={cn(
            "absolute bottom-[calc(100%+10px)] w-[min(308px,88vw)]",
            "bg-card border border-border rounded-2xl shadow-xl",
            panelAlignClass,
          )}
        >
          {/* Bubble header */}
          <div className="flex items-center gap-2.5 px-3 py-2.5 border-b border-border">
            <img
              src="/dr-springy-nobg.png"
              alt="Dr. Springy"
              className="h-8 w-8 rounded-full object-cover object-top flex-shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold leading-tight">Dr. Springy</p>
              <p className="text-[10px] text-muted-foreground font-mono truncate">
                {isOnline ? "AI Medical Assistant" : "Offline — queued mode"}
              </p>
            </div>
            <div className="flex items-center gap-0.5">
              {voiceSupported && (
                <button
                  data-no-drag
                  onClick={() => setIsMuted((m) => !m)}
                  className="flex items-center justify-center h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground active:text-foreground"
                  aria-label={isMuted ? "Unmute voice" : "Mute voice"}
                >
                  {isMuted
                    ? <VolumeX className="h-3.5 w-3.5" />
                    : <Volume2 className="h-3.5 w-3.5" />}
                </button>
              )}
              <button
                data-no-drag
                onClick={() => setMode("expanded")}
                className="flex items-center justify-center h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground active:text-foreground"
                aria-label="Expand full chat"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
              <button
                data-no-drag
                onClick={() => setMode("idle")}
                className="flex items-center justify-center h-8 w-8 rounded-lg text-muted-foreground hover:text-foreground active:text-foreground"
                aria-label="Close"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Last response preview */}
          <div className="px-3 py-2.5 min-h-[52px]">
            {isAiPending ? (
              <p className="text-xs text-muted-foreground italic">Thinking…</p>
            ) : lastAiMsg ? (
              <p className="text-xs leading-relaxed line-clamp-3">{lastAiMsg.content}</p>
            ) : (
              <p className="text-xs text-muted-foreground leading-relaxed">
                Hi! I'm Dr. Springy.{" "}
                {isOnline
                  ? "Tap the mic or type to get started."
                  : "You're offline — I'll queue your questions."}
              </p>
            )}
          </div>

          {/* Page context hint */}
          <div className="px-3 pb-1.5">
            <p className="text-[10px] text-muted-foreground font-mono">
              📍 {pageLabel(location)} page
            </p>
          </div>

          {/* Input row */}
          <div
            data-no-drag
            className="px-3 pb-3 pt-1 flex items-center gap-2"
          >
            <Input
              data-no-drag
              placeholder={
                isListening
                  ? "Listening…"
                  : voiceSupported && !isMuted
                  ? "Type or tap mic…"
                  : "Type a question…"
              }
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isAiPending || isListening}
              className="flex-1 h-10 text-sm font-mono"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage(input);
                }
              }}
              aria-label="Message Dr. Springy"
            />
            {voiceSupported && !isMuted && (
              <button
                data-no-drag
                onClick={handleVoiceTap}
                className={cn(
                  "flex items-center justify-center h-10 w-10 rounded-xl flex-shrink-0",
                  isListening
                    ? "bg-red-500 text-white active:bg-red-600"
                    : "bg-secondary text-muted-foreground hover:text-foreground active:text-foreground",
                )}
                aria-label={isListening ? "Stop recording" : "Speak to Dr. Springy"}
              >
                {isListening
                  ? <MicOff className="h-4 w-4" />
                  : <Mic className="h-4 w-4" />}
              </button>
            )}
            <button
              data-no-drag
              onClick={() => sendMessage(input)}
              disabled={isAiPending || !input.trim()}
              className="flex items-center justify-center h-10 w-10 rounded-xl flex-shrink-0 bg-primary text-primary-foreground disabled:opacity-40 active:opacity-75"
              aria-label="Send"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ── Expanded full chat panel ─────────────────────────────────────── */}
      {mode === "expanded" && (
        <div
          data-no-drag
          className={cn(
            "absolute bottom-[calc(100%+10px)] flex flex-col",
            "w-[min(360px,90vw)] h-[min(500px,70vh)]",
            "bg-card border border-border rounded-2xl shadow-2xl",
            panelAlignClass,
          )}
        >
          {/* Expanded header */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border shrink-0">
            <img
              src="/dr-springy-nobg.png"
              alt="Dr. Springy"
              className="h-10 w-10 rounded-full object-cover object-top flex-shrink-0"
            />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm leading-tight">Dr. Springy</p>
              <p className="text-xs text-muted-foreground font-mono">
                {isOnline ? "AI Medical Assistant · Groq" : "Offline mode"}
              </p>
            </div>
            <div className="flex items-center gap-0.5">
              {!isOnline && (
                <span className="flex items-center gap-1 text-xs text-amber-400 px-2 py-1 rounded bg-amber-500/10 border border-amber-500/20 mr-1">
                  <WifiOff className="h-3 w-3" /> Offline
                </span>
              )}
              {messages.length > 0 && (
                <button
                  data-no-drag
                  onClick={handleSave}
                  className="flex items-center gap-1 px-2 py-1.5 rounded-md text-xs text-muted-foreground hover:text-foreground active:text-foreground"
                  aria-label="Save conversation"
                >
                  {saved
                    ? "Saved ✓"
                    : <><Bookmark className="h-3.5 w-3.5" /><span className="ml-1">Save</span></>}
                </button>
              )}
              <button
                data-no-drag
                onClick={() => setMode("bubble")}
                className="flex items-center justify-center h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground active:text-foreground"
                aria-label="Minimise"
              >
                <Minimize2 className="h-4 w-4" />
              </button>
              <button
                data-no-drag
                onClick={() => setMode("idle")}
                className="flex items-center justify-center h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground active:text-foreground"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Reconnect banner */}
          {isOnline && hasPending && (
            <div className="px-4 py-2 bg-blue-950/60 border-b border-blue-700/50 text-blue-300 text-xs flex items-center justify-between shrink-0">
              <span>Queued messages ready</span>
              <button
                data-no-drag
                onClick={triggerSync}
                className="underline underline-offset-2 hover:text-blue-100 active:text-blue-100"
              >
                Sync now
              </button>
            </div>
          )}

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 px-4 py-4 overflow-y-auto space-y-3 scroll-touch"
            aria-live="polite"
            aria-label="Chat messages"
          >
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center gap-3 text-muted-foreground px-4">
                <img
                  src="/dr-springy-nobg.png"
                  alt=""
                  className="h-20 w-20 object-contain object-top opacity-70"
                  aria-hidden
                />
                <div>
                  <p className="text-sm font-medium">Hello! I'm Dr. Springy.</p>
                  <p className="text-xs mt-1">
                    {isOnline
                      ? "Ask me anything — I'm here to help."
                      : "You're offline — I'll queue your questions."}
                  </p>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    "flex gap-2 max-w-[90%]",
                    msg.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto",
                  )}
                >
                  {msg.role === "assistant" && (
                    <img
                      src="/dr-springy-nobg.png"
                      alt=""
                      className="flex-shrink-0 h-8 w-8 rounded-full object-cover object-top self-end"
                      aria-hidden
                    />
                  )}
                  <div
                    className={cn(
                      "rounded-2xl px-3 py-2 text-sm leading-relaxed break-words",
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground rounded-tr-sm"
                        : "bg-muted text-foreground rounded-tl-sm",
                      msg.pending && "opacity-60 italic",
                    )}
                  >
                    {msg.pending && (
                      <Clock className="h-3 w-3 inline mr-1 mb-0.5" aria-hidden />
                    )}
                    {msg.content}
                  </div>
                </div>
              ))
            )}

            {isAiPending && (
              <div className="flex gap-2 max-w-[80%] mr-auto">
                <img
                  src="/dr-springy-nobg.png"
                  alt=""
                  className="flex-shrink-0 h-8 w-8 rounded-full object-cover object-top self-end"
                  aria-hidden
                />
                <div className="rounded-2xl rounded-tl-sm px-4 py-2.5 bg-muted text-muted-foreground text-sm">
                  Thinking…
                </div>
              </div>
            )}
          </div>

          {/* Expanded input */}
          <div
            data-no-drag
            className="px-4 py-3 border-t border-border shrink-0"
          >
            <div className="flex gap-2">
              {voiceSupported && !isMuted && (
                <button
                  data-no-drag
                  onClick={handleVoiceTap}
                  className={cn(
                    "flex items-center justify-center h-11 w-11 rounded-xl flex-shrink-0",
                    isListening
                      ? "bg-red-500 text-white active:bg-red-600"
                      : "bg-secondary text-muted-foreground hover:text-foreground active:text-foreground",
                  )}
                  aria-label={isListening ? "Stop recording" : "Voice input"}
                >
                  {isListening
                    ? <MicOff className="h-4 w-4" />
                    : <Mic className="h-4 w-4" />}
                </button>
              )}
              <Input
                data-no-drag
                placeholder={
                  isListening
                    ? "Listening…"
                    : isOnline
                    ? "Ask Dr. Springy…"
                    : "Queue message (sends when online)"
                }
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isAiPending || isListening}
                className="flex-1 h-11 font-mono text-sm"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage(input);
                  }
                }}
                aria-label="Chat message"
              />
              <button
                data-no-drag
                onClick={() => sendMessage(input)}
                disabled={isAiPending || !input.trim()}
                className="flex items-center justify-center h-11 w-11 rounded-xl flex-shrink-0 bg-primary text-primary-foreground disabled:opacity-40 active:opacity-75"
                aria-label="Send"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center justify-between mt-2">
              <p className="text-[10px] text-muted-foreground font-mono">
                📍 {pageLabel(location)} page
              </p>
              {voiceSupported && (
                <button
                  data-no-drag
                  onClick={() => setIsMuted((m) => !m)}
                  className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground active:text-foreground"
                >
                  {isMuted
                    ? <><VolumeX className="h-3 w-3" /> Voice off</>
                    : <><Volume2 className="h-3 w-3" /> Voice on</>}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── The mascot ───────────────────────────────────────────────────── */}
      <div
        className="relative cursor-grab active:cursor-grabbing select-none"
        style={{ width: 96, height: 120 }}
        role="button"
        tabIndex={0}
        aria-label="Dr. Springy — tap to chat, drag to move"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") toggleMode();
        }}
      >
        {/* Listening pulse ring */}
        {isListening && (
          <span
            aria-hidden
            style={{
              position: "absolute",
              inset: -8,
              borderRadius: "50%",
              border: "2px solid rgb(248 113 113)",
              animation: "springy-pulse 1s ease-out infinite",
            }}
          />
        )}

        {/* Active-mode indicator */}
        {mode !== "idle" && !isListening && (
          <span
            aria-hidden
            style={{
              position: "absolute",
              inset: -4,
              borderRadius: "50%",
              border: "1px solid hsl(var(--primary) / 0.3)",
            }}
          />
        )}

        {/* Offline dot */}
        {!isOnline && (
          <span
            className="absolute top-1 right-1 h-3 w-3 rounded-full bg-amber-500 border-2 border-background z-10"
            aria-label="Offline"
          />
        )}

        {/* ZZZ bubbles — only shown when sleeping */}
        {scene === "sleeping" && (
          <span aria-hidden style={{ position: "absolute", top: 0, right: -18, pointerEvents: "none" }}>
            <span style={{
              position: "absolute", top: 28, right: 0,
              fontSize: 15, fontWeight: 700, color: "#60A5FA",
              animation: "spr-zzz 3.5s ease-out infinite",
              display: "block",
            }}>Z</span>
            <span style={{
              position: "absolute", top: 16, right: -6,
              fontSize: 11, fontWeight: 700, color: "#93C5FD",
              animation: "spr-zzz 3.5s ease-out 1.2s infinite",
              display: "block",
            }}>Z</span>
            <span style={{
              position: "absolute", top: 6, right: -10,
              fontSize: 8, fontWeight: 700, color: "#BFDBFE",
              animation: "spr-zzz 3.5s ease-out 2.4s infinite",
              display: "block",
            }}>Z</span>
          </span>
        )}

        {/* The real image — CSS animation swaps per scene */}
        <img
          src="/dr-springy-nobg.png"
          alt="Dr. Springy AI assistant"
          draggable={false}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            objectPosition: "center top",
            transformOrigin: "50% 85%",
            filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.4))",
            ...(scene === "desk_idle" && {
              animation: "spr-idle 9s ease-in-out infinite",
            }),
            ...(scene === "desk_busy" && {
              animation: "spr-busy 1.8s ease-in-out infinite",
            }),
            ...(scene === "sleeping" && {
              animation: "spr-sleep 2.5s ease-in-out forwards, spr-breathe 4s ease-in-out 2.5s infinite",
            }),
          }}
        />
      </div>
    </div>
  );
}
