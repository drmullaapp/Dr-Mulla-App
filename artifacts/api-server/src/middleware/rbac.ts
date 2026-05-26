/**
 * Role-Based Access Control middleware.
 *
 * Must be used after requireAuth — it expects req.user to be set.
 *
 * Roles: admin > doctor > staff > patient
 *
 * Usage:
 *   router.get("/admin", requireAuth, requireRole("admin"), handler)
 *   router.get("/clinical", requireAuth, requireRole("admin", "doctor", "staff"), handler)
 */

import type { Request, Response, NextFunction } from "express";
import { createClient } from "@supabase/supabase-js";
import { config } from "../config";

export type Role = "admin" | "doctor" | "staff" | "patient";

export function requireRole(...roles: Role[]) {
  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized: requireAuth must run first" });
      return;
    }

    const supabase = createClient(
      config.supabase.url,
      config.supabase.serviceRoleKey
    );

    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", req.user.id);

    if (error) {
      req.log.error({ err: error }, "rbac role lookup failed");
      res.status(500).json({ error: "Internal server error" });
      return;
    }

    if (!data?.length) {
      res.status(403).json({ error: "Forbidden: no roles assigned to this user" });
      return;
    }

    const userRoles = data.map((r: { role: string }) => r.role as Role);
    const allowed = roles.some((r) => userRoles.includes(r));

    if (!allowed) {
      res.status(403).json({
        error: `Forbidden: requires one of [${roles.join(", ")}]`,
      });
      return;
    }

    req.roles = userRoles;
    next();
  };
}
