import { useState } from "react";
import {
  getAdminStatus,
  getWhatsappThreads,
  getChatHistory,
} from "@workspace/api-client-react";
import type { ChatHistoryEntry, AiChatMessage } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Database, MessageCircle, Bot, Clock, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useOfflineQuery } from "@/hooks/useOfflineQuery";
import { CachedDataBanner } from "@/components/CachedDataBanner";

export default function Admin() {
  const [expandedThreadId, setExpandedThreadId] = useState<string | null>(null);
  const [expandedChatId,   setExpandedChatId]   = useState<string | null>(null);

  const {
    data:      status,
    isLoading: isStatusLoading,
    isCached:  isStatusCached,
    cachedAt:  statusCachedAt,
    refetch:   refetchStatus,
  } = useOfflineQuery({
    cacheKey: "admin-status",
    queryFn:  getAdminStatus,
    ttl:      30_000, // 30 s — status changes quickly
  });

  const {
    data:      threadsData,
    isLoading: isThreadsLoading,
    isCached:  isThreadsCached,
    cachedAt:  threadsCachedAt,
    refetch:   refetchThreads,
  } = useOfflineQuery({
    cacheKey: "whatsapp-threads",
    queryFn:  getWhatsappThreads,
    ttl:      2 * 60_000,
  });

  const {
    data:      chatHistoryData,
    isLoading: isChatLoading,
    isCached:  isChatCached,
    cachedAt:  chatCachedAt,
    refetch:   refetchChat,
  } = useOfflineQuery({
    cacheKey: "chat-history",
    queryFn:  getChatHistory,
    ttl:      5 * 60_000,
  });

  const threads: ReturnType<typeof getWhatsappThreads> extends Promise<infer T>
    ? T extends { threads: infer U } ? U : never[]
    : never[] = (threadsData as any)?.threads ?? [];

  const chats: ChatHistoryEntry[] = (chatHistoryData as any)?.conversations ?? [];

  return (
    <div className="w-full pt-6 space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Admin Dashboard</h1>
        <p className="text-muted-foreground text-sm">
          System configuration and activity logs.
        </p>
      </div>

      <Tabs defaultValue="status" className="w-full">
        <TabsList className="grid w-full grid-cols-3 bg-muted/50 border border-border/50 h-auto py-1">
          <TabsTrigger value="status"   data-testid="tab-status"   className="py-3 text-sm min-h-[48px]">System</TabsTrigger>
          <TabsTrigger value="whatsapp" data-testid="tab-whatsapp" className="py-3 text-sm min-h-[48px]">WhatsApp</TabsTrigger>
          <TabsTrigger value="chat"     data-testid="tab-chat"     className="py-3 text-sm min-h-[48px]">Web Chat</TabsTrigger>
        </TabsList>

        {/* ── System status ─────────────────────────────────────────────── */}
        <TabsContent value="status" className="pt-5 space-y-4">
          {isStatusCached && (
            <CachedDataBanner
              cachedAt={statusCachedAt}
              isRefreshing={isStatusLoading}
              onRefresh={refetchStatus}
            />
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatusCard
              icon={<Bot className="w-5 h-5 text-primary" />}
              title="AI Provider"
              isLoading={isStatusLoading && !status}
            >
              <div className="font-mono text-sm">{status?.ai?.provider ?? "Unknown"}</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {status?.ai?.model ?? "No model"}
              </div>
            </StatusCard>

            <StatusCard
              icon={<MessageCircle className="w-5 h-5 text-primary" />}
              title="WhatsApp"
              isLoading={isStatusLoading && !status}
            >
              <Badge
                variant={status?.whatsapp?.configured ? "default" : "destructive"}
                className="font-mono text-xs"
              >
                {status?.whatsapp?.configured ? "Configured" : "Not Configured"}
              </Badge>
              <div className="text-xs text-muted-foreground mt-1">
                {status?.whatsapp?.threadCount ?? 0} threads active
              </div>
            </StatusCard>

            <StatusCard
              icon={<Database className="w-5 h-5 text-primary" />}
              title="Supabase"
              isLoading={isStatusLoading && !status}
            >
              <Badge
                variant={status?.supabase?.connected ? "default" : "destructive"}
                className="font-mono text-xs bg-green-500/20 text-green-500 hover:bg-green-500/20 border-green-500/20"
              >
                {status?.supabase?.connected ? "Connected" : "Disconnected"}
              </Badge>
            </StatusCard>
          </div>
        </TabsContent>

        {/* ── WhatsApp threads ───────────────────────────────────────────── */}
        <TabsContent value="whatsapp" className="pt-5 space-y-4">
          {isThreadsCached && (
            <CachedDataBanner
              cachedAt={threadsCachedAt}
              isRefreshing={isThreadsLoading}
              onRefresh={refetchThreads}
            />
          )}
          <Card className="border-border/50 bg-card/30">
            <CardHeader>
              <CardTitle className="text-base">WhatsApp Threads</CardTitle>
            </CardHeader>
            <CardContent>
              {isThreadsLoading && !threads.length ? (
                <LoadingRows />
              ) : !threads.length ? (
                <EmptyState icon={<Phone />} text="No threads yet." />
              ) : (
                <div className="space-y-3">
                  {threads.map((thread: any) => (
                    <div
                      key={thread.phone}
                      className="border border-border/50 rounded-lg overflow-hidden bg-background/50"
                    >
                      <button
                        type="button"
                        className="w-full min-h-[68px] p-4 flex items-center justify-between text-left hover:bg-muted/20 active:bg-muted/30 transition-colors"
                        onClick={() =>
                          setExpandedThreadId(
                            expandedThreadId === thread.phone ? null : thread.phone
                          )
                        }
                        data-testid={`thread-${thread.phone}`}
                        aria-expanded={expandedThreadId === thread.phone}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="bg-primary/10 p-2 rounded-full text-primary shrink-0">
                            <Phone className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-mono text-sm font-medium truncate">
                              {thread.phone}
                            </div>
                            <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3" />
                              {new Date(thread.updatedAt).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <Badge variant="secondary" className="font-mono text-xs shrink-0 ml-2">
                          {thread.messages.length} msgs
                        </Badge>
                      </button>

                      {expandedThreadId === thread.phone && (
                        <div className="p-4 border-t border-border/50 bg-card/50 space-y-3 max-h-96 overflow-y-auto scroll-touch">
                          {thread.messages.map((msg: any, idx: number) => (
                            <div
                              key={idx}
                              className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                            >
                              <div
                                className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                                  msg.role === "user"
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-muted text-foreground"
                                }`}
                              >
                                {msg.content}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Saved web chats ────────────────────────────────────────────── */}
        <TabsContent value="chat" className="pt-5 space-y-4">
          {isChatCached && (
            <CachedDataBanner
              cachedAt={chatCachedAt}
              isRefreshing={isChatLoading}
              onRefresh={refetchChat}
            />
          )}
          <Card className="border-border/50 bg-card/30">
            <CardHeader>
              <CardTitle className="text-base">Saved Web Chats</CardTitle>
            </CardHeader>
            <CardContent>
              {isChatLoading && !chats.length ? (
                <LoadingRows />
              ) : !chats.length ? (
                <EmptyState icon={<MessageCircle />} text="No saved conversations yet." />
              ) : (
                <div className="space-y-3">
                  {chats.map((chat) => (
                    <div
                      key={chat.id}
                      className="border border-border/50 rounded-lg overflow-hidden bg-background/50"
                    >
                      <button
                        type="button"
                        className="w-full min-h-[68px] p-4 flex items-center justify-between text-left hover:bg-muted/20 active:bg-muted/30 transition-colors"
                        onClick={() =>
                          setExpandedChatId(
                            expandedChatId === chat.id ? null : chat.id
                          )
                        }
                        data-testid={`chat-${chat.id}`}
                        aria-expanded={expandedChatId === chat.id}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="bg-primary/10 p-2 rounded-full text-primary shrink-0">
                            <Bot className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-sm truncate">
                              {chat.title || "Untitled Conversation"}
                            </div>
                            <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3" />
                              {new Date(chat.createdAt).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <Badge variant="secondary" className="font-mono text-xs shrink-0 ml-2">
                          {chat.messages.length} msgs
                        </Badge>
                      </button>

                      {expandedChatId === chat.id && (
                        <div className="p-4 border-t border-border/50 bg-card/50 space-y-3 max-h-96 overflow-y-auto scroll-touch">
                          {chat.messages.map((msg: AiChatMessage, idx: number) => (
                            <div
                              key={idx}
                              className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                            >
                              <div
                                className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                                  msg.role === "user"
                                    ? "bg-primary text-primary-foreground"
                                    : "bg-muted text-foreground border border-border/50"
                                }`}
                              >
                                {msg.content}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── Shared sub-components ─────────────────────────────────────────────────────

function StatusCard({
  icon,
  title,
  isLoading,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  isLoading: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card className="border-border/50 bg-card/30">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? <Skeleton className="h-6 w-32" /> : <div className="space-y-1">{children}</div>}
      </CardContent>
    </Card>
  );
}

function LoadingRows() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-16 w-full" />
    </div>
  );
}

function EmptyState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="text-center py-10 text-muted-foreground border border-dashed border-border/50 rounded-lg">
      <div className="w-8 h-8 mx-auto mb-2 opacity-20">{icon}</div>
      <p className="text-sm">{text}</p>
    </div>
  );
}
