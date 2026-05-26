import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const userProfilesTable = pgTable("user_profiles", {
  id:         uuid("id").primaryKey(),
  email:      text("email").notNull(),
  fullName:   text("full_name"),
  createdAt:  timestamp("created_at",  { withTimezone: true }).defaultNow(),
  updatedAt:  timestamp("updated_at",  { withTimezone: true }).defaultNow(),
  // ── offline-sync fields (added in migration 0003) ──────────────────────────
  deletedAt:  timestamp("deleted_at",  { withTimezone: true }),
  deviceId:   text("device_id"),
  syncStatus: text("sync_status").notNull().default("synced"),
});

export const insertUserProfileSchema = createInsertSchema(userProfilesTable).omit({
  createdAt:  true,
  updatedAt:  true,
  deletedAt:  true,
  syncStatus: true,
});

export const selectUserProfileSchema = createSelectSchema(userProfilesTable);

export type InsertUserProfile = z.infer<typeof insertUserProfileSchema>;
export type UserProfile = typeof userProfilesTable.$inferSelect;
