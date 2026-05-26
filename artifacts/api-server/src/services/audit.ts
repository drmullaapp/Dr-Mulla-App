/**
 * Audit logging service.
 *
 * Call logAudit() to record any important action in the system.
 * Writes use the service_role key so RLS never blocks them.
 * All writes are fire-and-forget — they never block the main request.
 *
 * Common actions:
 *   auth.login, auth.logout
 *   whatsapp.send, whatsapp.receive, whatsapp.thread_deleted
 *   chat.created, chat.deleted
 *   admin.user_role_granted, admin.user_role_revoked
 *   ai.chat_request
 */

import { createClient } from "@supabase/supabase-js";
import { config } from "../config";
import { logger } from "../lib/logger";

export type AuditEntry = {
  userId?: string | null;
  action: string;
  resourceType?: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
};

export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    const supabase = createClient(
      config.supabase.url,
      config.supabase.serviceRoleKey
    );
    const { error } = await supabase.from("audit_logs").insert({
      user_id: entry.userId ?? null,
      action: entry.action,
      resource_type: entry.resourceType ?? null,
      resource_id: entry.resourceId ?? null,
      metadata: entry.metadata ?? null,
      ip_address: entry.ipAddress ?? null,
      user_agent: entry.userAgent ?? null,
    });

    if (error) {
      logger.warn({ err: error }, "audit log write failed");
    }
  } catch (err) {
    logger.warn({ err }, "audit log exception");
  }
}
