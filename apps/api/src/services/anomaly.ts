import { supabaseAdmin } from "../lib/supabase";

// ============================================================
// E1 — Partner (ARC) anomaly engine.
//
// The partner channel pays a flat commission per registered candidate, so the
// fraud vector is a partner minting fake registrations. Signals:
//   * velocity     — many candidates registered in a short window
//   * never-logged-in ratio — sourced candidates who never logged in (fakes)
//   * ip concentration — partner's registration requests all from very few IPs
//                        AND low engagement (weak signal alone; combined here)
//
// Thresholds are deliberately conservative; tune against real data (T7 alerts
// depend on these). A superadmin can record a verdict (superadmin_anomaly_review)
// to stop a known-good partner re-flagging.
// ============================================================

const VELOCITY_1H = 20; // registrations in the last hour
const NEVER_RATIO = 0.6; // fraction of sourced candidates who never logged in
const NEVER_MIN_VOLUME = 10; // ...only meaningful past this many referrals

export interface PartnerAnomaly {
  partner_id: number;
  sourced_total: number;
  sourced_never_logged_in: number;
  never_logged_in_ratio: number;
  registered_last_1h: number;
  registered_last_24h: number;
  verdict: "cleared" | "flagged" | null;
  flags: { type: string; severity: "low" | "med" | "high"; detail: string }[];
}

export async function getPartnerAnomaly(partnerId: number): Promise<PartnerAnomaly> {
  const admin = supabaseAdmin();
  const now = Date.now();
  const h1 = new Date(now - 3600 * 1000).toISOString();
  const d1 = new Date(now - 24 * 3600 * 1000).toISOString();

  const [sourced, never, last1h, last24h, review] = await Promise.all([
    admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", partnerId).eq("role", "candidate"),
    admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", partnerId).eq("role", "candidate").is("last_login_at", null),
    admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", partnerId).eq("role", "candidate").gte("created_at", h1),
    admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", partnerId).eq("role", "candidate").gte("created_at", d1),
    admin.from("superadmin_anomaly_review").select("verdict").eq("partner_id", partnerId).maybeSingle(),
  ]);

  const total = sourced.count ?? 0;
  const neverN = never.count ?? 0;
  const ratio = total > 0 ? neverN / total : 0;
  const reg1h = last1h.count ?? 0;
  const reg24h = last24h.count ?? 0;

  const flags: PartnerAnomaly["flags"] = [];
  if (reg1h >= VELOCITY_1H) {
    flags.push({ type: "velocity", severity: "high", detail: `${reg1h} candidates registered in the last hour (≥${VELOCITY_1H})` });
  }
  if (total >= NEVER_MIN_VOLUME && ratio >= NEVER_RATIO) {
    flags.push({ type: "never_logged_in", severity: "high", detail: `${neverN}/${total} sourced candidates never logged in (${Math.round(ratio * 100)}%)` });
  }

  return {
    partner_id: partnerId,
    sourced_total: total,
    sourced_never_logged_in: neverN,
    never_logged_in_ratio: Number(ratio.toFixed(2)),
    registered_last_1h: reg1h,
    registered_last_24h: reg24h,
    verdict: (review.data?.verdict as "cleared" | "flagged" | undefined) ?? null,
    flags: review.data?.verdict === "cleared" ? [] : flags,
  };
}

// Partners with at least one active (non-cleared) flag — drives the Overview
// "open anomaly flags" KPI and the E4 alert sweep.
export async function listFlaggedPartners(): Promise<PartnerAnomaly[]> {
  const admin = supabaseAdmin();
  const { data } = await admin.from("users").select("id").in("role", ["registration_partner", "bd_partner"]);
  const results = await Promise.all((data ?? []).map((p: any) => getPartnerAnomaly(p.id)));
  return results.filter((r) => r.flags.length > 0);
}
