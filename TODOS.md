# TODOS

Deferred work captured during planning reviews. Each item has enough context to
pick up cold.

## Superadmin system (from /plan-ceo-review + /plan-eng-review, 2026-05)

### P2 — Unify away `admin_activity_log`
- **What:** After the superadmin console reads `activity_log` exclusively, drop
  the legacy `admin_activity_log` table/view.
- **Why:** Single source of truth; removes the deprecated-view shim left by T2b.
- **Context:** T2b repoints `logAdmin()` + `partner.ts` employer-lead writes to
  `activity_log` and leaves `admin_activity_log` as a view. Drop once nothing
  reads it.
- **Blocked by:** Superadmin console shipped and verified.

### P2 — Auth lookup caching
- **What:** Cache the JWT→user mapping in `authJwt` (short TTL in-memory, or
  verify the Supabase JWT locally) instead of a remote `getUser()` + `users`
  SELECT on every authenticated request.
- **Why:** Every authed request pays a remote round-trip + DB hit; the
  superadmin timeline/trace endpoints are read-heavy and amplify it.
- **Pros:** Large platform-wide latency win. **Cons:** cache invalidation on
  ban/role-change (suspended users must lose access promptly).
- **Context:** `apps/api/src/middleware/auth.ts:34-42`. Pre-existing, not caused
  by the superadmin feature. Surfaced in eng-review performance section.

### P3 — Read-only "view as user" impersonation
- **What:** Let super_admin see exactly what a given user sees (read-only).
- **Why:** Powerful debugging/support tool.
- **Cons:** Real security risk; needs its own threat model + audit design.
- **Context:** Deferred from CEO review expansion scan.

### P3 — Scheduled forensic snapshot to object storage
- **What:** Periodic export of `activity_log` to cold object storage on a cron.
- **Why:** Off-box forensic retention beyond the 180d hot window.
- **Context:** Baseline export endpoint covers v1; this automates it.
