import { Router } from "express";
import { z } from "zod";
import { authJwt, requireAdmin } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import { maskUser } from "../lib/superadminMask";
import { dayDigest, DIGEST_COLUMNS } from "../lib/activityDigest";
import { getPartnerAnomaly, listFlaggedPartners } from "../services/anomaly";
import { randomUUID } from "node:crypto";
import { HttpError } from "../middleware/error";
import { MITRA_PROOF_TYPES, mitraKycBucket, mitraRateCard } from "../services/mitraProgram";
import { completeCandidateDeletion, erasurePolicy } from "../services/candidateDeletion";

// ============================================================
// /api/superadmin — forensic console API. super_admin only.
//
// Every read here writes its OWN audit row (decision Q2: who-viewed-whom).
// Note: the global capture middleware skips GETs, so these explicit
// logSuperadminView() calls are the single source of superadmin-view audit
// (no double counting).
// ============================================================

const r = Router();
r.use(authJwt, requireAdmin("super_admin"));

async function logSuperadminView(adminId: number, action: string, targetType?: string, targetId?: number, meta?: any) {
  await supabaseAdmin().from("activity_log").insert({
    actor_id: adminId, actor_role: "admin", action: `superadmin.view.${action}`,
    target_type: targetType ?? null, target_id: targetId ?? null, meta: meta ?? null,
  });
}

const RangeSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  actor_id: z.coerce.number().int().optional(),
  actor_role: z.string().optional(),
  action: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  reveal: z.coerce.boolean().optional(),
});

// Sanity endpoint for the web layout role-gate (returns 403 via middleware if
// the caller is not super_admin).
r.get("/me", (req, res) => {
  res.json({ id: req.user!.id, email: req.user!.email, role: req.user!.role, admin_role: req.user!.admin_role });
});

r.get("/recruitment-reports", async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin().from("recruitment_message_reports").select("id,reason,created_at,recruitment_messages(body,application_id)")
      .is("reviewed_at", null).order("created_at").limit(50);
    if (error) throw error;
    await logSuperadminView(req.user!.id, "recruitment_reports");
    res.set("Cache-Control", "no-store").json({ reports: data });
  } catch (error) { next(error); }
});

r.post("/recruitment-reports/:id/review", async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.coerce.number().int().positive().safe() }).parse(req.params);
    const { error } = await supabaseAdmin().from("recruitment_message_reports").update({ reviewed_at: new Date().toISOString(), reviewed_by: req.user!.id })
      .eq("id", id).is("reviewed_at", null);
    if (error) throw error;
    res.json({ ok: true });
  } catch (error) { next(error); }
});

r.get("/mitra/review", async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin().from("mitra_enrollments").select("id,candidate_id,required_proofs,created_at")
      .eq("status", "submitted").order("created_at").limit(50);
    if (error) throw error;
    await logSuperadminView(req.user!.id, "mitra_enrollments");
    res.set("Cache-Control", "no-store").json({ enrollments: data });
  } catch (error) { next(error); }
});

r.post("/mitra/documents/download", async (req, res, next) => {
  try {
    const input = z.object({ enrollment_id: z.string().uuid(), kind: z.enum(MITRA_PROOF_TYPES) }).parse(req.body);
    const admin = supabaseAdmin();
    const { data, error } = await admin.from("mitra_documents").select("object_path,mitra_enrollments!inner(candidate_id)")
      .eq("mitra_enrollments.status", "submitted").eq("enrollment_id", input.enrollment_id).eq("kind", input.kind).maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, "mitra_document_unavailable");
    const signed = await admin.storage.from(mitraKycBucket()).createSignedUrl(data.object_path, 120, { download: true });
    if (signed.error) throw signed.error;
    await logSuperadminView(req.user!.id, "mitra_document", "candidate", undefined, { kind: input.kind, enrollment_id: input.enrollment_id });
    res.set("Cache-Control", "no-store").json({ url: signed.data.signedUrl });
  } catch (error) { next(error); }
});

r.post("/mitra/review", async (req, res, next) => {
  try {
    const { id, status } = z.object({ id: z.string().uuid(), status: z.enum(["verified", "changes_requested"]) }).parse(req.body);
    const { data, error } = await supabaseAdmin().from("mitra_enrollments").update({ status, reviewed_by: req.user!.id, reviewed_at: new Date().toISOString() })
      .eq("id", id).eq("status", "submitted").not("candidate_id", "is", null).select("id").maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(409, "mitra_review_unavailable");
    res.json({ ok: true });
  } catch (error) { next(error); }
});

r.get("/mitra/awards", async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin().from("mitra_awards").select("id,referral_id,payment_id,amount_paise,status,rate_card_version,created_at")
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    await logSuperadminView(req.user!.id, "mitra_awards");
    res.set("Cache-Control", "no-store").json({ awards: data, rate_card: mitraRateCard() });
  } catch (error) { next(error); }
});

r.post("/mitra/awards", async (req, res, next) => {
  try {
    const input = z.object({ referral_id: z.string().uuid(), payment_id: z.number().int().positive().safe(), placement_id: z.number().int().positive().safe().optional(),
      salary_paise: z.number().int().positive().max(999_999_999).optional() }).parse(req.body);
    const rate = mitraRateCard();
    if (!rate) throw new HttpError(503, "mitra_rate_card_unavailable");
    const { data, error } = await supabaseAdmin().rpc("verify_mitra_award", {
      p_id: randomUUID(), p_referral: input.referral_id, p_payment: input.payment_id, p_placement: input.placement_id ?? null,
      p_salary_paise: input.salary_paise ?? null, p_rate_card: rate.version, p_rate_date: rate.effective_date, p_operator: req.user!.id,
    });
    if (error) throw error;
    if (data?.error) throw new HttpError(409, data.error);
    res.status(201).json(data);
  } catch (error) { next(error); }
});

r.put("/mitra/awards/:id", async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const input = z.object({ status: z.enum(["verified", "payable", "paid", "on_hold", "cancelled"]), payout_reference: z.string().trim().regex(/^[a-z0-9_-]{4,80}$/i).optional() }).parse(req.body);
    const rate = mitraRateCard();
    if (!rate) throw new HttpError(503, "mitra_rate_card_unavailable");
    const { data, error } = await supabaseAdmin().rpc("move_mitra_award", {
      p_award: id, p_status: input.status, p_minimum: rate.minimum_paise, p_payout: input.payout_reference ?? null, p_operator: req.user!.id,
    });
    if (error) throw error;
    if (data?.error) throw new HttpError(409, data.error);
    res.json({ ok: true });
  } catch (error) { next(error); }
});

r.get("/candidate-deletions", async (req, res, next) => {
  try {
    const { status, page } = z.object({
      status: z.enum(["queued", "processing", "completed"]).default("queued"),
      page: z.coerce.number().int().min(1).max(1000).default(1),
    }).parse(req.query);
    const start = (page - 1) * 50;
    const { data, error } = await supabaseAdmin().from("candidate_deletion_requests")
      .select("receipt, candidate_id, status, requested_at, reviewed_at, reviewed_by, completed_at, completed_by, policy_reference, evidence_reference")
      .eq("status", status).order("requested_at").order("receipt").range(start, start + 50);
    if (error) throw error;
    await logSuperadminView(req.user!.id, "candidate_deletions", undefined, undefined, { status, page });
    res.set("Cache-Control", "no-store").json({ requests: data.slice(0, 50), has_more: data.length > 50, erasure_ready: !!erasurePolicy() });
  } catch (error) { next(error); }
});

r.post("/candidate-deletions/start-review", async (req, res, next) => {
  try {
    const { reference } = z.object({ reference: z.string().uuid() }).parse(req.body);
    const { data, error } = await supabaseAdmin().from("candidate_deletion_requests")
      .update({ status: "processing", reviewed_at: new Date().toISOString(), reviewed_by: req.user!.id })
      .eq("receipt", reference).eq("status", "queued").select("candidate_id").maybeSingle();
    if (error) throw error;
    if (!data) { res.status(409).json({ error: "request_already_reviewed" }); return; }
    res.json({ ok: true });
  } catch (error) { next(error); }
});

r.post("/candidate-deletions/complete", async (req, res, next) => {
  try {
    const { reference, evidence } = z.object({ reference: z.string().uuid(), evidence: z.string().trim().regex(/^[\w.-]{4,80}$/) }).parse(req.body);
    await completeCandidateDeletion(reference, req.user!.id, evidence);
    res.set("Cache-Control", "no-store").json({ ok: true });
  } catch (error) { next(error); }
});

// Overview KPIs: event volume, by-role breakdown (24h), open anomaly flags.
r.get("/summary", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const d1 = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const [{ count: total }, { count: last24h }, flagged] = await Promise.all([
      admin.from("activity_log").select("*", { count: "exact", head: true }),
      admin.from("activity_log").select("*", { count: "exact", head: true }).gte("created_at", d1),
      listFlaggedPartners(),
    ]);
    res.json({
      total_events: total ?? 0,
      events_last_24h: last24h ?? 0,
      open_anomaly_flags: flagged.length,
      flagged_partners: flagged,
    });
  } catch (e) { next(e); }
});

// Activity timeline with filters + pagination.
r.get("/timeline", async (req, res, next) => {
  try {
    const q = RangeSchema.parse(req.query);
    let query = supabaseAdmin().from("activity_log").select("*").order("created_at", { ascending: false });
    if (q.from) query = query.gte("created_at", q.from);
    if (q.to) query = query.lte("created_at", `${q.to}T23:59:59Z`);
    if (q.actor_id) query = query.eq("actor_id", q.actor_id);
    if (q.actor_role) query = query.eq("actor_role", q.actor_role);
    if (q.action) query = query.ilike("action", `%${q.action}%`);
    const limit = q.limit ?? 100;
    const offset = q.offset ?? 0;
    query = query.range(offset, offset + limit - 1);
    const { data, error } = await query;
    if (error) throw error;
    await logSuperadminView(req.user!.id, "timeline", undefined, undefined, { filters: q });
    res.json({ events: data, limit, offset });
  } catch (e) { next(e); }
});

// Per-actor session reconstruction (E2): user header + chronological activity.
r.get("/trace/:userId", async (req, res, next) => {
  try {
    const userId = z.coerce.number().int().parse(req.params.userId);
    const reveal = req.query.reveal === "1" || req.query.reveal === "true";
    const admin = supabaseAdmin();
    const [{ data: user }, { data: events, error }] = await Promise.all([
      admin.from("users").select("id, name, email, mobile, role, status, last_login_at, created_at, referred_by").eq("id", userId).maybeSingle(),
      admin.from("activity_log").select("*").eq("actor_id", userId).order("created_at", { ascending: false }).limit(500),
    ]);
    if (error) throw error;
    await logSuperadminView(req.user!.id, "trace", "user", userId, { reveal });
    res.json({
      user: user ? maskUser(user, reveal) : { id: userId, removed: true },
      events,
    });
  } catch (e) { next(e); }
});

// ARC oversight: all partners with sourced counts, commission totals, payouts, flags.
r.get("/partners", async (req, res, next) => {
  try {
    const reveal = req.query.reveal === "1" || req.query.reveal === "true";
    const admin = supabaseAdmin();
    const { data: partners, error } = await admin
      .from("users")
      .select("id, name, email, mobile, role, status, created_at")
      .in("role", ["registration_partner", "bd_partner"])
      .order("created_at", { ascending: false });
    if (error) throw error;

    const enriched = await Promise.all((partners ?? []).map(async (p: any) => {
      const [{ count: sourcedC }, { count: sourcedE }, commQ, payoutQ, anomaly] = await Promise.all([
        admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", p.id).eq("role", "candidate"),
        admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", p.id).eq("role", "employer"),
        admin.from("partner_commissions").select("amount, status").eq("partner_id", p.id),
        admin.from("partner_payouts").select("amount, status").eq("partner_id", p.id),
        getPartnerAnomaly(p.id),
      ]);
      const earned = (commQ.data ?? []).reduce((s: number, c: any) => s + Number(c.amount), 0);
      const pendingPayout = (payoutQ.data ?? []).filter((x: any) => x.status !== "paid").reduce((s: number, x: any) => s + Number(x.amount), 0);
      return {
        ...maskUser(p, reveal),
        sourced_candidates: sourcedC ?? 0,
        sourced_employers: sourcedE ?? 0,
        commission_earned: earned,
        pending_payout: pendingPayout,
        anomaly,
      };
    }));

    await logSuperadminView(req.user!.id, "partners", undefined, undefined, { count: enriched.length });
    res.json({ partners: enriched });
  } catch (e) { next(e); }
});

// Partner detail: sourced users, commissions, payouts, employer leads, anomaly.
r.get("/partners/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const reveal = req.query.reveal === "1" || req.query.reveal === "true";
    const admin = supabaseAdmin();
    const [{ data: partner }, { data: sourced }, { data: commissions }, { data: payouts }, { data: leads }, anomaly] = await Promise.all([
      admin.from("users").select("id, name, email, mobile, role, status, created_at").eq("id", id).maybeSingle(),
      admin.from("users").select("id, name, email, role, status, last_login_at, created_at").eq("referred_by", id),
      admin.from("partner_commissions").select("*").eq("partner_id", id).order("created_at", { ascending: false }),
      admin.from("partner_payouts").select("*").eq("partner_id", id).order("created_at", { ascending: false }),
      admin.from("activity_log").select("*").eq("actor_id", id).eq("action", "partner.employer_lead").order("created_at", { ascending: false }),
      getPartnerAnomaly(id),
    ]);
    await logSuperadminView(req.user!.id, "partner_detail", "user", id, { reveal });
    res.json({
      partner: partner ? maskUser(partner, reveal) : { id, removed: true },
      sourced: (sourced ?? []).map((u: any) => maskUser(u, reveal)),
      commissions, payouts, employer_leads: leads, anomaly,
    });
  } catch (e) { next(e); }
});

// Record an anomaly verdict ("mark not fraud" / re-flag).
r.post("/partners/:id/review", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const { verdict, note } = z.object({
      verdict: z.enum(["cleared", "flagged"]), note: z.string().optional(),
    }).parse(req.body);
    await supabaseAdmin().from("superadmin_anomaly_review").upsert({
      partner_id: id, verdict, note, reviewed_by: req.user!.id, reviewed_at: new Date().toISOString(),
    });
    // Capture logs the generic http.POST (params only). Record the verdict
    // (which lives in the body, not captured) as a semantic event too.
    await supabaseAdmin().from("activity_log").insert({
      actor_id: req.user!.id, actor_role: "admin", action: "superadmin.anomaly_review",
      target_type: "user", target_id: id, meta: { verdict, note },
    });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Digest verify: recompute a day's hash and compare to activity_digest.
r.get("/digest/verify", async (req, res, next) => {
  try {
    const day = z.string().parse(req.query.day); // YYYY-MM-DD
    const admin = supabaseAdmin();
    const { data: rows, error } = await admin
      .from("activity_log").select(DIGEST_COLUMNS)
      .gte("created_at", `${day}T00:00:00Z`).lte("created_at", `${day}T23:59:59.999Z`)
      .order("id", { ascending: true });
    if (error) throw error;
    const recomputed = dayDigest(rows ?? []);
    const { data: stored } = await admin.from("activity_digest").select("*").eq("day", day).maybeSingle();
    await logSuperadminView(req.user!.id, "digest_verify", undefined, undefined, { day });
    res.json({
      day,
      recomputed_count: (rows ?? []).length,
      recomputed_digest: recomputed,
      stored: stored ?? null,
      match: stored ? stored.digest === recomputed && Number(stored.row_count) === (rows ?? []).length : null,
    });
  } catch (e) { next(e); }
});

// Export filtered activity_log as JSON or CSV. Date-range required, capped.
const EXPORT_CAP = 50000;
r.get("/export", async (req, res, next) => {
  try {
    const q = z.object({
      from: z.string(), to: z.string(), format: z.enum(["json", "csv"]).optional(),
      actor_id: z.coerce.number().int().optional(), actor_role: z.string().optional(),
    }).parse(req.query);
    const admin = supabaseAdmin();
    let countQ = admin.from("activity_log").select("*", { count: "exact", head: true })
      .gte("created_at", q.from).lte("created_at", `${q.to}T23:59:59Z`);
    if (q.actor_id) countQ = countQ.eq("actor_id", q.actor_id);
    if (q.actor_role) countQ = countQ.eq("actor_role", q.actor_role);
    const { count } = await countQ;
    if ((count ?? 0) > EXPORT_CAP) {
      return res.status(413).json({ error: "export_too_large", message: `Result has ${count} rows (cap ${EXPORT_CAP}). Narrow the date range or filters.` });
    }
    let query = admin.from("activity_log").select("*")
      .gte("created_at", q.from).lte("created_at", `${q.to}T23:59:59Z`)
      .order("created_at", { ascending: false }).limit(EXPORT_CAP);
    if (q.actor_id) query = query.eq("actor_id", q.actor_id);
    if (q.actor_role) query = query.eq("actor_role", q.actor_role);
    const { data, error } = await query;
    if (error) throw error;
    await logSuperadminView(req.user!.id, "export", undefined, undefined, { ...q, rows: data?.length });

    if (q.format === "csv") {
      const cols = ["id", "actor_id", "actor_role", "action", "target_type", "target_id", "method", "route", "status_code", "ip", "created_at"];
      const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const lines = [cols.join(",")].concat((data ?? []).map((row: any) => cols.map((c) => esc(row[c])).join(",")));
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="activity_${q.from}_${q.to}.csv"`);
      return res.send(lines.join("\n"));
    }
    res.json({ events: data, count: data?.length });
  } catch (e) { next(e); }
});

export default r;
