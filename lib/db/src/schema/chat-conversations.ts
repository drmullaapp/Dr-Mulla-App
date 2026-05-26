import { pgTable, uuid, text, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const chatConversationsTable = pgTable("chat_conversations", {
  id:         uuid("id").defaultRandom().primaryKey(),
  userId:     uuid("user_id"),
  title:      text("title"),
  messages:   jsonb("messages").notNull().default([]),
  createdAt:  timestamp("created_at",  { withTimezone: true }).defaultNow(),
  updatedAt:  timestamp("updated_at",  { withTimezone: true }).defaultNow(),
  // ── offline-sync fields (added in migration 0003) ──────────────────────────
  deletedAt:  timestamp("deleted_at",  { withTimezone: true }),
  deviceId:   text("device_id"),
  syncStatus: text("sync_status").notNull().default("synced"),
});

export const insertChatConversationSchema = createInsertSchema(
  chatConversationsTable
).omit({
  id:         true,
  createdAt:  true,
  updatedAt:  true,
  deletedAt:  true,
  syncStatus: true,
});

export const selectChatConversationSchema = createSelectSchema(chatConversationsTable);

export type InsertChatConversation = z.infer<typeof insertChatConversationSchema>;
export type ChatConversation = typeof chatConversationsTable.$inferSelect;
