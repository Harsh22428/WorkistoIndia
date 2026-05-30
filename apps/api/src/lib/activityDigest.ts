import { createHash } from "node:crypto";

// Canonical daily digest over activity_log rows. Used by BOTH the digest cron
// (writes activity_digest) and the digest-verify endpoint (recomputes +
// compares) — they MUST hash identically, so this lives in one place.
// Rows must be ordered by id ascending before hashing.
export function dayDigest(rows: any[]): string {
  const h = createHash("sha256");
  for (const row of rows) {
    h.update(
      JSON.stringify([
        row.id, row.actor_id, row.actor_role, row.action,
        row.target_type, row.target_id, row.status_code, row.created_at,
      ]),
    );
  }
  return h.digest("hex");
}

export const DIGEST_COLUMNS =
  "id, actor_id, actor_role, action, target_type, target_id, status_code, created_at";
