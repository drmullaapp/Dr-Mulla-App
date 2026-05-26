/**
 * Audit middleware factory.
 *
 * Wraps a route to automatically log successful actions to audit_logs.
 * Only fires on 2xx responses — errors are not audited here.
 * Never blocks the response (fire-and-forget).
 *
 * Usage:
 *   router.post("/whatsapp/send",
 *     requireAuth,
 *     requireRole("admin", "doctor", "staff"),
 *     audit("whatsapp.send", "message"),
 *     sendHandler
 *   )
 */

import type { Request, Response, NextFunction } from "express";
import { logAudit } from "../services/audit";

export function audit(action: string, resourceType?: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const originalJson = res.json.bind(res);

    res.json = function (body) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        logAudit({
          userId: req.user?.id ?? null,
          action,
          resourceType,
          resourceId:
            (req.params["id"] ?? req.params["phone"] ?? undefined) as
              | string
              | undefined,
          metadata: {
            method: req.method,
            path: req.path,
          },
          ipAddress:
            (req.headers["x-forwarded-for"] as string | undefined) ??
            req.ip ??
            undefined,
          userAgent: req.headers["user-agent"] ?? undefined,
        }).catch(() => {});
      }
      return originalJson(body);
    };

    next();
  };
}
