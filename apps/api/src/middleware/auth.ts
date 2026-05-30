import { NextFunction, Request, Response } from "express";
import { HttpError } from "./error";
import { supabaseAdmin } from "../lib/supabase";
import type { Role } from "@workisto/shared";

export interface AuthUser {
  id: number;
  auth_id: string;
  email: string;
  role: Role;
  admin_role?: string | null;
  status: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
      accessToken?: string;
    }
  }
}

export async function authJwt(req: Request, _res: Response, next: NextFunction) {
  try {
    const hdr = req.headers.authorization ?? "";
    const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
    if (!token) throw new HttpError(401, "missing_token");

    const admin = supabaseAdmin();
    // Verify the access token via Supabase. Works with both legacy HS256 and
    // new asymmetric (ES256/RS256) signing keys.
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData?.user) throw new HttpError(401, "invalid_token");
    const authId = authData.user.id;

    const { data, error } = await admin
      .from("users")
      .select("id, auth_id, email, role, admin_role, status")
      .eq("auth_id", authId)
      .single();
    if (error || !data) throw new HttpError(401, "user_not_provisioned");
    if (data.status === "suspended") throw new HttpError(403, "account_suspended");

    req.user = data as AuthUser;
    req.accessToken = token;
    next();
  } catch (e) {
    next(e);
  }
}

export function requireRole(...allowed: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new HttpError(401, "unauthenticated"));
    if (!allowed.includes(req.user.role)) return next(new HttpError(403, "forbidden"));
    next();
  };
}

export function requireAdmin(...adminRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || req.user.role !== "admin") return next(new HttpError(403, "admin_only"));
    if (adminRoles.length && !adminRoles.includes(req.user.admin_role ?? "")) {
      return next(new HttpError(403, "insufficient_admin_role"));
    }
    next();
  };
}
