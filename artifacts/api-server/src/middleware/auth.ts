/**
 * Authentication middleware.
 *
 * Verifies a Supabase JWT from the Authorization header and attaches
 * req.user = { id, email } for downstream middleware/routes.
 *
 * Usage:
 *   router.get("/protected", requireAuth, handler)
 *   router.get("/admin-only", requireAuth, requireRole("admin"), handler)
 */

import type { Request, Response, NextFunction } from "express";
import { createClient } from "@supabase/supabase-js";
import { config } from "../config";

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : undefined;

  if (!token) {
    res.status(401).json({ error: "Unauthorized: missing Bearer token" });
    return;
  }

  const supabase = createClient(config.supabase.url, config.supabase.anonKey);
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);

  if (error || !user) {
    res.status(401).json({ error: "Unauthorized: invalid or expired token" });
    return;
  }

  req.user = { id: user.id, email: user.email ?? "" };
  next();
}
