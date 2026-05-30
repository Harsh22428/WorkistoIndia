import { NextFunction, Request, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";

// ============================================================
// Global activity capture — append-only audit of every authenticated mutation.
//
// Mounted ONCE at app.use("/api", capture, routes). It registers a
// res.on("finish") listener and returns immediately. The listener runs AFTER
// the matched sub-router's authJwt has set req.user (finish fires post-handler),
// so req.user is available even though this middleware is global. This mirrors
// the existing morgan("tiny") response logger — same pattern, writes to a table.
//
//   request ─▶ [capture registers finish listener] ─▶ authJwt ─▶ handler
//                                                                   │
//                                          res 'finish' ◀───────────┘
//                                                │
//                  skip if !req.user (public)    │   skip if read (GET/HEAD)
//                                                ▼
//                       redact (denylist + params-only) ─▶ fire-and-forget INSERT
//
// SAFETY: never throws into the request path; the INSERT is fire-and-forget
// with a .catch so a logging failure can never turn a 2xx into a 500.
// ============================================================

// Routes whose bodies/params must never be persisted (credentials, payment).
const DENYLIST_PREFIXES = ["/api/auth", "/api/payment"];

// Only these HTTP methods are real "activities". Reads (GET/HEAD) would flood
// the log; superadmin read-auditing is handled explicitly in the superadmin
// routes (who-viewed-whom), not here.
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function isDenylisted(originalUrl: string): boolean {
  return DENYLIST_PREFIXES.some((p) => originalUrl.startsWith(p));
}

// First numeric route param is the most likely semantic target id.
export function firstNumericParam(params: Record<string, string>): number | null {
  for (const v of Object.values(params ?? {})) {
    const n = Number(v);
    if (Number.isInteger(n) && String(n) === String(v)) return n;
  }
  return null;
}

export function captureMiddleware(req: Request, res: Response, next: NextFunction) {
  const startedAt = Date.now();

  res.on("finish", () => {
    try {
      // Only authenticated actors, only mutations.
      if (!req.user) return;
      if (!MUTATING.has(req.method)) return;

      const denied = isDenylisted(req.originalUrl);
      // Route pattern (e.g. /api/employer/applications/:id/action) without query.
      const routePattern = `${req.baseUrl}${req.route?.path ?? ""}` || req.path;

      const meta = denied ? null : { params: req.params ?? {} };
      const targetId = denied ? null : firstNumericParam(req.params as Record<string, string>);
      // target_type = first path segment after /api (e.g. "employer", "partner").
      const seg = req.baseUrl.split("/").filter(Boolean);
      const targetType = denied ? null : seg[1] ?? null;

      const row = {
        actor_id: req.user.id,
        actor_role: req.user.role,
        action: `http.${req.method}`,
        target_type: targetType,
        target_id: targetId,
        method: req.method,
        route: routePattern,
        status_code: res.statusCode,
        ip: req.ip ?? null,
        latency_ms: Date.now() - startedAt,
        meta,
      };

      // Fire-and-forget. A write failure must never affect the request, which
      // has already completed. Log it for the activity_log_write_failures metric.
      void (async () => {
        try {
          const { error } = await supabaseAdmin().from("activity_log").insert(row);
          if (error) console.error("[capture] activity_log insert failed", error.message);
        } catch (e: any) {
          console.error("[capture] activity_log insert threw", e?.message);
        }
      })();
    } catch (e: any) {
      // Defensive: capture must never crash the finish handler.
      console.error("[capture] unexpected", e?.message);
    }
  });

  next();
}
