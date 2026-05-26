import { pgTable, uuid, text, timestamp, pgEnum, unique } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const userRoleEnum = pgEnum("user_role", [
  "admin",
  "doctor",
  "staff",
  "patient",
]);

export type Role = (typeof userRoleEnum.enumValues)[number];

export const ROLES = userRoleEnum.enumValues;

export const userRolesTable = pgTable(
  "user_roles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    role: userRoleEnum("role").notNull(),
    grantedBy: uuid("granted_by"),
    grantedAt: timestamp("granted_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [unique().on(table.userId, table.role)]
);

export const insertUserRoleSchema = createInsertSchema(userRolesTable).omit({
  id: true,
  grantedAt: true,
});

export const selectUserRoleSchema = createSelectSchema(userRolesTable);

export type InsertUserRole = z.infer<typeof insertUserRoleSchema>;
export type UserRole = typeof userRolesTable.$inferSelect;
