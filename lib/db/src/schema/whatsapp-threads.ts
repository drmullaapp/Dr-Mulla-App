import { pgTable, text, timestamp, jsonb, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const whatsappThreadsTable = pgTable("whatsapp_threads", {
  phone:      text("phone").primaryKey(),
  messages:   jsonb("messages").notNull().default([]),
  patientId:  uuid("patient_id"),
  createdAt:  timestamp("created_at",  { withTimezone: true }).defaultNow(),
  updatedAt:  timestamp("updated_at",  { withTimezone: true }).defaultNow(),
  // ── offline-sync fields (added in migration 0003) ──────────────────────────
  deletedAt:  timestamp("deleted_at",  { withTimezone: true }),
  deviceId:   text("device_id"),
  syncStatus: text("sync_status").notNull().default("synced"),
});

export const insertWhatsappThreadSchema = createInsertSchema(
  whatsappThreadsTable
).omit({ createdAt: true, updatedAt: true, deletedAt: true, syncStatus: true });

export const selectWhatsappThreadSchema = createSelectSchema(whatsappThreadsTable);

export type InsertWhatsappThread = z.infer<typeof insertWhatsappThreadSchema>;
export type WhatsappThread = typeof whatsappThreadsTable.$inferSelect;
