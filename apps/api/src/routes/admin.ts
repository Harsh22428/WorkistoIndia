import { Router } from "express";
import { z } from "zod";
import { authJwt, requireAdmin } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import {
  VerifyEmployerSchema, BanUserSchema, ApproveJobSchema, FeatureJobSchema,
  QrRejectSchema,
} from "@workisto/shared";
import { HttpError } from "../middleware/error";
import { refundEmployer } from "../services/entitlements";
import { activateAfterPayment } from "../services/paymentActivation";
import { resolvePaymentScreenshotUrl } from "../lib/storage";
import { notifyWalkinAlert } from "../services/notifications";
import { awardReferralPointOnProfileComplete } from "../services/partnerReferral";
import { loadCompletePartnerUserIds } from "../services/partnerKyc";

const r = Router();
r.use(authJwt, requireAdmin());

// Semantic admin audit → unified activity_log (single source of truth for the
// /superadmin console). Replaces the legacy admin_activity_log writes.
async function logAdmin(adminId: number, action: string, targetType: string, targetId: number, meta?: any) {
  await supabaseAdmin().from("activity_log").insert({
    actor_id: adminId,
    actor_role: "admin",
    action: `admin.${action}`,
    target_type: targetType,
    target_id: targetId,
    meta,
  });
}

// Aadhaar is sensitive PII — show only the last 4 digits by default. Full number
// is exposed only via an explicit ?reveal=1 request, which is audit-logged.
function maskAadhaar(a?: string | null): string | null {
  if (!a) return a ?? null;
  const d = a.replace(/\D/g, "");
  return d.length >= 4 ? `XXXX XXXX ${d.slice(-4)}` : "XXXX";
}

// PAN is sensitive PII — show only the last 4 chars by default. Full value is
// exposed only via an explicit ?reveal=1 request, which is audit-logged.
function maskPan(p?: string | null): string | null {
  if (!p) return p ?? null;
  const s = p.trim().toUpperCase();
  return s.length >= 4 ? `XXXXXX${s.slice(-4)}` : "XXXX";
}

r.get("/dashboard", async (_req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const [{ count: candidates }, { count: employers }, { count: jobs }, { count: applications }, revenueQ, hiresQ] = await Promise.all([
      admin.from("users").select("*", { count: "exact", head: true }).eq("role", "candidate"),
      admin.from("users").select("*", { count: "exact", head: true }).eq("role", "employer"),
      admin.from("jobs").select("*", { count: "exact", head: true }).eq("status", "active"),
      admin.from("applications").select("*", { count: "exact", head: true }),
      admin.from("payments").select("amount").eq("payment_status", "success"),
      admin.from("applications").select("*", { count: "exact", head: true }).eq("application_status", "hired"),
    ]);
    const revenue = (revenueQ.data ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0);
    res.json({ candidates, employers, active_jobs: jobs, applications, revenue, hires: hiresQ.count });
  } catch (e) { next(e); }
});

r.get("/users", async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("users").select("*, candidate_profiles(profile_score, skills, current_location)").eq("role", "candidate").order("created_at", { ascending: false }).limit(500);
    res.json({ users: data });
  } catch (e) { next(e); }
});

r.get("/employers", async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("employers").select("*, users(name, email, mobile)").order("created_at", { ascending: false });
    res.json({ employers: data });
  } catch (e) { next(e); }
});

// Full employer profile for the admin "View details" drawer. Bundles everything
// needed to judge whether a company is real before verifying it: company profile
// (address, website, logo, industry, description), the HR contact and whether
// their email/mobile are actually verified, plan/credit state, and their posting
// history (a fraud signal — brand-new account spraying job posts).
r.get("/employers/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const admin = supabaseAdmin();
    const { data: employer, error } = await admin
      .from("employers")
      .select("*, users(id, name, email, mobile, status, role, email_verified, mobile_verified, last_login_at, created_at)")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    if (!employer) throw new HttpError(404, "employer_not_found");

    const [jobsQ, activeQ, appsQ, paymentsQ, recentQ] = await Promise.all([
      admin.from("jobs").select("id", { count: "exact", head: true }).eq("employer_id", id),
      admin.from("jobs").select("id", { count: "exact", head: true }).eq("employer_id", id).eq("status", "active"),
      // applications has no employer_id — count through the job it belongs to.
      admin.from("applications").select("id, jobs!inner(employer_id)", { count: "exact", head: true }).eq("jobs.employer_id", id),
      admin.from("payments").select("amount").eq("user_id", (employer as any).user_id).eq("payment_status", "success"),
      admin
        .from("jobs")
        .select("id, job_title, location, status, created_at")
        .eq("employer_id", id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    res.json({
      employer,
      stats: {
        jobs_total: jobsQ.count ?? 0,
        jobs_active: activeQ.count ?? 0,
        applications_total: appsQ.count ?? 0,
        amount_paid: (paymentsQ.data ?? []).reduce((sum: number, p: any) => sum + Number(p.amount ?? 0), 0),
      },
      recent_jobs: recentQ.data ?? [],
    });
  } catch (e) { next(e); }
});

r.get("/jobs", async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("jobs").select("*, employers(company_name)").order("created_at", { ascending: false }).limit(500);
    res.json({ jobs: data });
  } catch (e) { next(e); }
});

r.get("/applications", async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("applications").select("*, jobs(job_title), users!applications_candidate_id_fkey(name, email)").order("applied_date", { ascending: false }).limit(500);
    res.json({ applications: data });
  } catch (e) { next(e); }
});

r.get("/payments", async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("payments").select("*, users(name, email)").order("created_at", { ascending: false }).limit(500);
    res.json({ payments: data });
  } catch (e) { next(e); }
});

// ── QR / UPI payment verification ────────────────────────────────────────────

const QrStatusQuerySchema = z.object({
  status: z.enum(["pending", "verified", "rejected"]).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

r.get("/qr-payments", async (req, res, next) => {
  try {
    const f = QrStatusQuerySchema.parse(req.query);
    const limit = f.limit ?? 50;
    const offset = f.offset ?? 0;
    const admin = supabaseAdmin();

    // Step 1: fetch QR detail rows with status filter + pagination.
    let qrQ = admin
      .from("qr_payment_details")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (f.status === "pending") {
      qrQ = qrQ
        .not("submitted_at", "is", null)
        .is("verified_at", null)
        .is("rejected_at", null);
    } else if (f.status === "verified") {
      qrQ = qrQ.not("verified_at", "is", null);
    } else if (f.status === "rejected") {
      qrQ = qrQ.not("rejected_at", "is", null);
    }

    const { data: qrRows, count, error: qrErr } = await qrQ;
    if (qrErr) {
      console.error("[admin/qr-payments] qr query error:", qrErr);
      throw new HttpError(500, "qr_payments_query_failed", { detail: qrErr.message });
    }

    const qrList = qrRows ?? [];
    const paymentIds = qrList.map((q: any) => q.payment_id);

    // Step 2: fetch the related payments and users in one go.
    let paymentRows: any[] = [];
    if (paymentIds.length) {
      const { data: payData, error: payErr } = await admin
        .from("payments")
        .select("id, user_id, amount, currency, payment_type, payment_status, gateway, plan_id, meta, created_at, users(name, email)")
        .in("id", paymentIds)
        .eq("gateway", "qr_code");
      if (payErr) {
        console.error("[admin/qr-payments] payment query error:", payErr);
        throw new HttpError(500, "qr_payments_query_failed", { detail: payErr.message });
      }
      paymentRows = payData ?? [];
    }

    // Step 3: fetch plan names separately (payments.plan_id has no FK).
    const planIds = Array.from(new Set(paymentRows.map((p: any) => p.plan_id).filter(Boolean)));
    let planMap = new Map<number, string>();
    if (planIds.length) {
      const { data: plansData, error: plansErr } = await admin
        .from("plans")
        .select("id, plan_name")
        .in("id", planIds);
      if (plansErr) {
        console.error("[admin/qr-payments] plans query error:", plansErr);
      } else {
        planMap = new Map((plansData ?? []).map((p: any) => [p.id, p.plan_name]));
      }
    }

    const payMap = new Map(paymentRows.map((p: any) => [p.id, p]));

    const rows = await Promise.all(qrList
      .filter((qr: any) => payMap.has(qr.payment_id))
      .map(async (qr: any) => {
        const payment = payMap.get(qr.payment_id);
        return {
          ...payment,
          plans: { plan_name: planMap.get(payment.plan_id) ?? null },
          qr: {
            ...qr,
            screenshot_url: await resolvePaymentScreenshotUrl(qr.screenshot_path, 3600),
          },
        };
      }));

    res.json({ rows, count: count ?? rows.length, limit, offset });
  } catch (e) { next(e); }
});

r.post("/qr-payments/:id/verify", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const admin = supabaseAdmin();

    const { data: pay } = await admin
      .from("payments")
      .select("*")
      .eq("id", id)
      .eq("gateway", "qr_code")
      .single();
    if (!pay) throw new HttpError(404, "payment_not_found");

    const { data: qr } = await admin
      .from("qr_payment_details")
      .select("*")
      .eq("payment_id", pay.id)
      .single();
    if (!qr) throw new HttpError(404, "qr_details_not_found");

    if (!qr.submitted_at) throw new HttpError(400, "qr_not_submitted");
    if (qr.verified_at) throw new HttpError(400, "qr_already_verified");
    if (qr.rejected_at) throw new HttpError(400, "qr_already_rejected");
    if (new Date(qr.expiry_at) <= new Date()) throw new HttpError(400, "qr_expired");

    // Confirm this UTR is not already tied to another verified payment.
    const { data: conflicting } = await admin
      .from("qr_payment_details")
      .select("payment_id")
      .eq("utr_submitted", qr.utr_submitted)
      .not("verified_at", "is", null)
      .neq("payment_id", pay.id)
      .maybeSingle();
    if (conflicting) throw new HttpError(409, "utr_already_verified");

    const notes = typeof req.body?.admin_notes === "string" ? req.body.admin_notes.trim() : null;
    const now = new Date().toISOString();

    const { error: payErr } = await admin
      .from("payments")
      .update({ payment_status: "success" })
      .eq("id", pay.id);
    if (payErr) throw new HttpError(500, "payment_update_failed", { detail: payErr.message });

    const { error: qrErr } = await admin
      .from("qr_payment_details")
      .update({ verified_by: req.user!.id, verified_at: now, admin_notes: notes || null })
      .eq("payment_id", pay.id);
    if (qrErr) throw new HttpError(500, "qr_update_failed", { detail: qrErr.message });

    pay.payment_status = "success";
    const activation = await activateAfterPayment(pay);

    await logAdmin(req.user!.id, "verify_qr_payment", "payment", pay.id, {
      amount: pay.amount,
      utr: qr.utr_submitted,
      plan_id: pay.plan_id,
      activation_status: activation.status,
    });

    await admin.from("notifications").insert({
      user_id: pay.user_id,
      title: "Payment verified",
      message: "Your UPI payment has been verified and your plan is now active.",
      notification_type: "system",
    });

    res.json({ ok: true, activation });
  } catch (e) { next(e); }
});

r.post("/qr-payments/:id/reject", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const { rejection_reason } = QrRejectSchema.parse(req.body);
    const admin = supabaseAdmin();

    const { data: pay } = await admin
      .from("payments")
      .select("*")
      .eq("id", id)
      .eq("gateway", "qr_code")
      .single();
    if (!pay) throw new HttpError(404, "payment_not_found");

    const { data: qr } = await admin
      .from("qr_payment_details")
      .select("*")
      .eq("payment_id", pay.id)
      .single();
    if (!qr) throw new HttpError(404, "qr_details_not_found");

    if (qr.verified_at) throw new HttpError(400, "qr_already_verified");
    if (qr.rejected_at) throw new HttpError(400, "qr_already_rejected");

    const now = new Date().toISOString();
    const { error: payErr } = await admin
      .from("payments")
      .update({ payment_status: "failed" })
      .eq("id", pay.id);
    if (payErr) throw new HttpError(500, "payment_update_failed", { detail: payErr.message });

    const { error: qrErr } = await admin
      .from("qr_payment_details")
      .update({ rejected_at: now, rejection_reason })
      .eq("payment_id", pay.id);
    if (qrErr) throw new HttpError(500, "qr_update_failed", { detail: qrErr.message });

    await logAdmin(req.user!.id, "reject_qr_payment", "payment", pay.id, {
      amount: pay.amount,
      utr: qr.utr_submitted,
      rejection_reason,
    });

    await admin.from("notifications").insert({
      user_id: pay.user_id,
      title: "Payment not verified",
      message: `We could not verify your UPI payment. Reason: ${rejection_reason}. Please retry or contact support.`,
      notification_type: "system",
    });

    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.post("/verify-employer", async (req, res, next) => {
  try {
    const { employer_id } = VerifyEmployerSchema.parse(req.body);
    const admin = supabaseAdmin();
    await admin.from("employers").update({ verification_status: "verified" }).eq("id", employer_id);
    await logAdmin(req.user!.id, "verify_employer", "employer", employer_id);
    // Employer "profile complete" = admin verified them. Award the BD partner
    // who referred them (if any). Idempotent; swallowed so it never blocks verify.
    const { data: emp } = await admin.from("employers").select("user_id").eq("id", employer_id).single();
    if (emp?.user_id) await awardReferralPointOnProfileComplete(admin, emp.user_id).catch(() => {});
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.post("/ban-user", async (req, res, next) => {
  try {
    const { user_id, reason } = BanUserSchema.parse(req.body);
    await supabaseAdmin().from("users").update({ status: "suspended" }).eq("id", user_id);
    await logAdmin(req.user!.id, "ban_user", "user", user_id, { reason });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.post("/delete-user", async (req, res, next) => {
  try {
    const { user_id } = z.object({ user_id: z.number().int() }).parse(req.body);
    await supabaseAdmin().from("users").delete().eq("id", user_id);
    await logAdmin(req.user!.id, "delete_user", "user", user_id);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.post("/approve-job", async (req, res, next) => {
  try {
    const { job_id } = ApproveJobSchema.parse(req.body);
    const admin = supabaseAdmin();
    const { data: job } = await admin.from("jobs").select("job_type").eq("id", job_id).single();
    await admin.from("jobs").update({ status: "active", approved_at: new Date().toISOString() }).eq("id", job_id);
    await logAdmin(req.user!.id, "approve_job", "job", job_id);
    // Fire-and-forget walk-in city fan-out (non-blocking)
    if (job?.job_type === "walk_in") {
      notifyWalkinAlert(job_id).catch((e) => console.error("[walkin-alert] fan-out failed", e));
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Rejecting a pending job refunds the job-post charge (quota slot or credits),
// fulfilling the "refunded automatically if your post is rejected" promise.
// Idempotent: the refund ledger row is keyed to the job so a double-reject
// can't double-refund.
r.post("/reject-job", async (req, res, next) => {
  try {
    const { job_id } = ApproveJobSchema.parse(req.body);
    const admin = supabaseAdmin();
    const { data: job } = await admin.from("jobs").select("id, employer_id, status").eq("id", job_id).single();
    if (!job) throw new HttpError(404, "job_not_found");

    await admin.from("jobs").update({ status: "closed" }).eq("id", job_id);

    // Find the original charge for this job and refund symmetrically, once.
    const { data: charge } = await admin
      .from("employer_credit_ledger")
      .select("id, reason, delta")
      .eq("ref_id", job_id)
      .in("reason", ["job_post", "job_post_quota"])
      .maybeSingle();
    const { data: alreadyRefunded } = await admin
      .from("employer_credit_ledger")
      .select("id").eq("ref_id", job_id).in("reason", ["job_post_refund", "job_post_refund_quota"]).maybeSingle();

    if (charge && !alreadyRefunded) {
      const source = charge.reason === "job_post_quota" ? "quota" : "credit";
      await refundEmployer(admin, job.employer_id, "job_post", source);
    }
    await logAdmin(req.user!.id, "reject_job", "job", job_id);
    res.json({ ok: true, refunded: !!charge && !alreadyRefunded });
  } catch (e) { next(e); }
});

r.post("/feature-job", async (req, res, next) => {
  try {
    const input = FeatureJobSchema.parse(req.body);
    const start = new Date();
    const end = new Date(Date.now() + input.duration_days * 86400 * 1000);
    await supabaseAdmin().from("job_features").insert({
      job_id: input.job_id, feature_start: start.toISOString(), feature_end: end.toISOString(), feature_type: input.feature_type,
    });
    await supabaseAdmin().from("jobs").update({ featured_status: true }).eq("id", input.job_id);
    await logAdmin(req.user!.id, "feature_job", "job", input.job_id, input);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// List ALL plans (including inactive) for the Career Services admin screen. The
// public GET /api/plans only returns active plans, so admins couldn't see or
// re-activate disabled ones. Admin-guarded via the router's authJwt+requireAdmin.
r.get("/services", async (_req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin().from("plans").select("*").order("price");
    if (error) throw error;
    res.json({ plans: data ?? [] });
  } catch (e) { next(e); }
});

r.put("/services/:id", async (req, res, next) => {
  try {
    const input = z.object({ price: z.number().optional(), active: z.boolean().optional(), features: z.array(z.string()).optional() }).parse(req.body);
    const { data } = await supabaseAdmin().from("plans").update(input).eq("id", req.params.id).select().single();
    await logAdmin(req.user!.id, "update_plan", "plan", Number(req.params.id), input);
    res.json({ plan: data });
  } catch (e) { next(e); }
});

// ── ARC (Authorized Registration Center) review ──────────────────────────────
// List all ARC applicants with their KYC + verification status. Aadhaar is
// masked here; the full number and the centre photo are only fetched via the
// per-id detail endpoint. Approve/reject live at /arc/:id/verify and /arc/:id/reject.
//
// Driven from users, not arc_profiles: KYC is resumable (0036), so a signed-up
// ARC may have no profile row yet (signup interrupted) or a half-filled one.
// Listing from the profile table hid exactly those people from review — the
// case this queue most needs to surface. Every registration_partner account
// appears here; `kyc_complete` says whether it is ready to act on.
r.get("/arc", async (_req, res, next) => {
  try {
    const complete = await loadCompletePartnerUserIds(supabaseAdmin(), "registration_partner");
    const { data, error } = await supabaseAdmin()
      .from("users")
      // Disambiguated FK: arc_profiles references users twice (user_id and
      // verified_by), so an unqualified embed is ambiguous and 300s.
      .select("id, name, email, mobile, status, created_at, referral_code, arc_profiles!arc_profiles_user_id_fkey(id, center_name, address, center_reg_number, gst_number, aadhar_number, pan_number, verification_status, rejection_reason, verified_at, kyc_submitted_at, activation_paid_at, created_at)")
      .eq("role", "registration_partner")
      .order("created_at", { ascending: false });
    if (error) throw error;
    const arcs = (data ?? []).map((u: any) => {
      const p = Array.isArray(u.arc_profiles) ? u.arc_profiles[0] : u.arc_profiles;
      return {
        // id is the arc_profiles id the detail/verify endpoints key on — null
        // when the partner hasn't submitted any KYC yet.
        id: p?.id ?? null,
        user_id: u.id,
        center_name: p?.center_name ?? null,
        address: p?.address ?? null,
        center_reg_number: p?.center_reg_number ?? null,
        gst_number: p?.gst_number ?? null,
        aadhar_number: maskAadhaar(p?.aadhar_number),
        pan_number: maskPan(p?.pan_number),
        verification_status: p?.verification_status ?? "pending",
        rejection_reason: p?.rejection_reason ?? null,
        verified_at: p?.verified_at ?? null,
        kyc_complete: complete.has(Number(u.id)),
        // The ₹299 activation fee. Stamped only when an admin approves the UPI
        // payment in the QR Payments queue, so this is the reviewer's signal
        // that the money is actually in before they verify the centre.
        activation_paid: Boolean(p?.activation_paid_at),
        activation_paid_at: p?.activation_paid_at ?? null,
        created_at: p?.created_at ?? u.created_at,
        referral_code: u.referral_code,
        users: { name: u.name, email: u.email, mobile: u.mobile, status: u.status },
      };
    });
    res.json({ arcs });
  } catch (e) { next(e); }
});

// ARC detail: full KYC incl. the centre photo. Aadhaar stays masked unless
// ?reveal=1 is passed, in which case the full number is returned AND the reveal
// is written to the activity log (auditable PII access).
r.get("/arc/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const reveal = req.query.reveal === "1" || req.query.reveal === "true";
    const { data: p, error } = await supabaseAdmin()
      .from("arc_profiles")
      .select("*, users!arc_profiles_user_id_fkey(name, email, mobile, status)")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    if (!p) throw new HttpError(404, "arc_not_found");
    if (reveal) await logAdmin(req.user!.id, "reveal_arc_aadhaar", "arc_profile", id);

    // The ₹299 activation fee, so a reviewer can see the money before approving
    // the centre. Looked up by user rather than by arc_profiles.
    // activation_payment_id, because that id is only written once the payment is
    // approved — a submission still sitting in the QR queue has to be visible
    // too, otherwise the reviewer can't tell "not paid" from "waiting on us".
    const admin = supabaseAdmin();
    const { data: payRow } = await admin
      .from("payments")
      .select("id, amount, payment_status, created_at")
      .eq("user_id", p.user_id)
      .eq("payment_type", "arc_activation")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let qrRow: any = null;
    if (payRow) {
      const { data } = await admin
        .from("qr_payment_details")
        .select("utr_submitted, submitted_at, verified_at, rejected_at, rejection_reason")
        .eq("payment_id", payRow.id)
        .maybeSingle();
      qrRow = data ?? null;
    }

    res.json({ arc: {
      ...p,
      aadhar_number: reveal ? p.aadhar_number : maskAadhaar(p.aadhar_number),
      pan_number: reveal ? p.pan_number : maskPan(p.pan_number),
      activation: {
        paid: Boolean(p.activation_paid_at),
        paid_at: p.activation_paid_at ?? null,
        payment_id: payRow?.id ?? null,
        amount: payRow ? Number(payRow.amount) : null,
        payment_status: payRow?.payment_status ?? null,
        utr: qrRow?.utr_submitted ?? null,
        submitted_at: qrRow?.submitted_at ?? null,
        rejected_at: qrRow?.rejected_at ?? null,
        rejection_reason: qrRow?.rejection_reason ?? null,
      },
    } });
  } catch (e) { next(e); }
});

// ── BD (Business Development) Partner review ─────────────────────────────────
// List all BD applicants with their KYC + verification status. Aadhaar and PAN
// are masked here; full numbers and document photos are only fetched via the
// per-id detail endpoint. Approve/reject live at /bd/:id/verify and /bd/:id/reject.
// Driven from users for the same reason as /arc above — partners with missing
// or half-filled KYC must still be visible to review.
r.get("/bd", async (_req, res, next) => {
  try {
    const complete = await loadCompletePartnerUserIds(supabaseAdmin(), "bd_partner");
    const { data, error } = await supabaseAdmin()
      .from("users")
      // Disambiguated FK, same reason as /arc above.
      .select("id, name, email, mobile, status, created_at, referral_code, bd_profiles!bd_profiles_user_id_fkey(id, area_of_operation, company_name, gst_number, aadhar_number, pan_number, verification_status, rejection_reason, verified_at, kyc_submitted_at, created_at)")
      .eq("role", "bd_partner")
      .order("created_at", { ascending: false });
    if (error) throw error;
    const bds = (data ?? []).map((u: any) => {
      const p = Array.isArray(u.bd_profiles) ? u.bd_profiles[0] : u.bd_profiles;
      return {
        id: p?.id ?? null,
        user_id: u.id,
        area_of_operation: p?.area_of_operation ?? null,
        company_name: p?.company_name ?? null,
        gst_number: p?.gst_number ?? null,
        aadhar_number: maskAadhaar(p?.aadhar_number),
        pan_number: maskPan(p?.pan_number),
        verification_status: p?.verification_status ?? "pending",
        rejection_reason: p?.rejection_reason ?? null,
        verified_at: p?.verified_at ?? null,
        kyc_complete: complete.has(Number(u.id)),
        created_at: p?.created_at ?? u.created_at,
        referral_code: u.referral_code,
        users: { name: u.name, email: u.email, mobile: u.mobile, status: u.status },
      };
    });
    res.json({ bds });
  } catch (e) { next(e); }
});

// BD detail: full KYC incl. Aadhaar/PAN photos. Aadhaar + PAN stay masked unless
// ?reveal=1 is passed, in which case the full numbers are returned AND the
// reveal is written to the activity log (auditable PII access).
r.get("/bd/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const reveal = req.query.reveal === "1" || req.query.reveal === "true";
    const { data: p, error } = await supabaseAdmin()
      .from("bd_profiles")
      .select("*, users!bd_profiles_user_id_fkey(name, email, mobile, status)")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    if (!p) throw new HttpError(404, "bd_not_found");
    if (reveal) await logAdmin(req.user!.id, "reveal_bd_kyc", "bd_profile", id);
    res.json({
      bd: {
        ...p,
        aadhar_number: reveal ? p.aadhar_number : maskAadhaar(p.aadhar_number),
        pan_number: reveal ? p.pan_number : maskPan(p.pan_number),
      },
    });
  } catch (e) { next(e); }
});

// ── ARC / BD verification (approve) ──────────────────────────────────────────
// The list/detail routes above are view-only; these are the approve actions.
// Approving an ARC's or BD's profile is their "profile complete" signal — it
// awards the referrer (a BD who referred an ARC) their completion point.
r.post("/arc/:id/verify", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const admin = supabaseAdmin();
    const { data: profile } = await admin.from("arc_profiles").select("user_id").eq("id", id).single();
    await admin.from("arc_profiles").update({
      verification_status: "verified",
      verified_at: new Date().toISOString(),
      verified_by: req.user!.id,
      rejection_reason: null,
    }).eq("id", id);
    await logAdmin(req.user!.id, "verify_arc", "arc_profile", id);
    if (profile?.user_id) await awardReferralPointOnProfileComplete(admin, profile.user_id).catch(() => {});
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.post("/bd/:id/verify", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const admin = supabaseAdmin();
    await admin.from("bd_profiles").update({
      verification_status: "verified",
      verified_at: new Date().toISOString(),
      verified_by: req.user!.id,
      rejection_reason: null,
    }).eq("id", id);
    await logAdmin(req.user!.id, "verify_bd", "bd_profile", id);
    // BD can't be referred (BD→BD not allowed), but call for symmetry — it
    // no-ops when there's no referrer.
    const { data: profile } = await admin.from("bd_profiles").select("user_id").eq("id", id).single();
    if (profile?.user_id) await awardReferralPointOnProfileComplete(admin, profile.user_id).catch(() => {});
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// ── ARC / BD rejection ───────────────────────────────────────────────────────
// Rejecting stores the reason (shown back to the partner in their dashboard and
// in the admin drawer) and notifies them so they can fix their KYC and re-apply.
const RejectPartnerSchema = z.object({ rejection_reason: z.string().trim().min(3).max(500) });

r.post("/arc/:id/reject", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const { rejection_reason } = RejectPartnerSchema.parse(req.body);
    const admin = supabaseAdmin();
    const { data: profile } = await admin.from("arc_profiles").select("user_id").eq("id", id).maybeSingle();
    if (!profile) throw new HttpError(404, "arc_not_found");
    const { error } = await admin.from("arc_profiles").update({
      verification_status: "rejected",
      rejection_reason,
      verified_at: null,
      verified_by: req.user!.id,
    }).eq("id", id);
    if (error) throw new HttpError(500, "arc_reject_failed", { detail: error.message });
    await logAdmin(req.user!.id, "reject_arc", "arc_profile", id, { rejection_reason });
    if (profile.user_id) {
      await admin.from("notifications").insert({
        user_id: profile.user_id,
        title: "ARC application not approved",
        message: `Your ARC registration could not be verified. Reason: ${rejection_reason}. Please correct your details and re-submit.`,
        notification_type: "system",
      });
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.post("/bd/:id/reject", async (req, res, next) => {
  try {
    const id = z.coerce.number().int().parse(req.params.id);
    const { rejection_reason } = RejectPartnerSchema.parse(req.body);
    const admin = supabaseAdmin();
    const { data: profile } = await admin.from("bd_profiles").select("user_id").eq("id", id).maybeSingle();
    if (!profile) throw new HttpError(404, "bd_not_found");
    const { error } = await admin.from("bd_profiles").update({
      verification_status: "rejected",
      rejection_reason,
      verified_at: null,
      verified_by: req.user!.id,
    }).eq("id", id);
    if (error) throw new HttpError(500, "bd_reject_failed", { detail: error.message });
    await logAdmin(req.user!.id, "reject_bd", "bd_profile", id, { rejection_reason });
    if (profile.user_id) {
      await admin.from("notifications").insert({
        user_id: profile.user_id,
        title: "BD partner application not approved",
        message: `Your BD partner registration could not be verified. Reason: ${rejection_reason}. Please correct your details and re-submit.`,
        notification_type: "system",
      });
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// ── Partner referral overview (who is owed what, settled offline) ───────────
// Lists every ARC/BD partner with their referral code, who they brought in, and
// the points they have earned.
//
// This used to split points into "verified" (status='paid') and "pending"
// (status='pending'). Nothing in the product ever sets a commission to 'paid' —
// there is no settle action — so the verified figure was structurally always
// zero and the split implied a workflow that does not exist. Points are now
// reported as one earned total, counted across every status so the number
// cannot silently drop if a settle step is added later.
r.get("/partner-referrals", async (_req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const { data: partners, error } = await admin
      .from("users")
      .select("id, name, email, mobile, role, referral_code, created_at")
      .in("role", ["registration_partner", "bd_partner"])
      .order("created_at", { ascending: false });
    if (error) throw error;

    const enriched = await Promise.all((partners ?? []).map(async (p: any) => {
      const [candQ, empQ, arcQ, pointsQ, payoutQ] = await Promise.all([
        admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", p.id).eq("role", "candidate"),
        admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", p.id).eq("role", "employer"),
        // BD partners bring ARC centres in, so their referral count is not
        // candidates-only the way an ARC's is — the admin table breaks the two
        // apart per role rather than showing one meaningless total.
        admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", p.id).eq("role", "registration_partner"),
        // One point per referred person who completed their profile, whatever
        // its settlement status.
        admin.from("partner_commissions").select("amount").eq("partner_id", p.id).eq("event_type", "verified_profile"),
        // Only money actually sent. partner_payouts rows start life as a
        // partner's withdrawal REQUEST, so summing every row reported a
        // request the moment it was made as though it had already been paid.
        admin.from("partner_payouts").select("amount").eq("partner_id", p.id).eq("status", "paid"),
      ]);
      const sum = (rows: any[] | null) => (rows ?? []).reduce((s: number, r: any) => s + Number(r.amount), 0);
      return {
        ...p,
        sourced_candidates: candQ.count ?? 0,
        sourced_arcs: arcQ.count ?? 0,
        // Kept for older BD rows referred before employers moved to the lead
        // flow — the table surfaces it only when it is actually non-zero.
        sourced_employers: empQ.count ?? 0,
        points_earned: sum(pointsQ.data),
        total_payout: sum(payoutQ.data),
      };
    }));

    res.json({ partners: enriched });
  } catch (e) { next(e); }
});

r.get("/activity-log", async (_req, res, next) => {
  try {
    // Admin-scoped slice of the unified activity_log. (No FK embed: activity_log
    // intentionally has no users FK so the trail survives user deletion.)
    const { data } = await supabaseAdmin()
      .from("activity_log")
      .select("*")
      .eq("actor_role", "admin")
      .order("created_at", { ascending: false })
      .limit(500);
    res.json({ log: data });
  } catch (e) { next(e); }
});

// ---------------- Superadmin Activity Logs console ----------------
// Read-only views over the append-only activity_log table. Super-admin only —
// the forensic trail is sensitive (IPs, routes, meta) and must not leak to
// moderator/support tiers. We never UPDATE/DELETE on activity_log here, so
// the table's append-only triggers remain undisturbed.

const LogQuerySchema = z.object({
  role: z.enum(["candidate", "employer", "registration_partner", "bd_partner", "admin"]).optional(),
  action: z.string().max(128).optional(),
  from: z.string().optional(),       // ISO date (YYYY-MM-DD) or full timestamp
  to: z.string().optional(),
  actor_id: z.coerce.number().int().optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

function applyLogFilters(q: any, f: z.infer<typeof LogQuerySchema>) {
  if (f.role) q = q.eq("actor_role", f.role);
  if (f.action) q = q.eq("action", f.action);
  if (f.actor_id != null) q = q.eq("actor_id", f.actor_id);
  if (f.from) q = q.gte("created_at", f.from);
  if (f.to) {
    // If `to` is a bare date, extend to end-of-day (exclusive next day at 00:00).
    const isBareDate = /^\d{4}-\d{2}-\d{2}$/.test(f.to);
    q = q.lt("created_at", isBareDate ? `${f.to}T23:59:59.999Z` : f.to);
  }
  return q;
}

// Hydrate actor names/emails in one round-trip (activity_log has no FK to users).
async function hydrateActors(rows: any[]) {
  const ids = Array.from(new Set(rows.map((r) => r.actor_id).filter((v) => v != null)));
  if (!ids.length) return rows.map((r) => ({ ...r, actor_name: null, actor_email: null }));
  const { data: users } = await supabaseAdmin().from("users").select("id, name, email").in("id", ids);
  const map = new Map<number, { name?: string; email?: string }>();
  (users ?? []).forEach((u: any) => map.set(u.id, { name: u.name, email: u.email }));
  return rows.map((r) => {
    const u = r.actor_id != null ? map.get(r.actor_id) : undefined;
    return { ...r, actor_name: u?.name ?? null, actor_email: u?.email ?? null };
  });
}

r.get("/activity-logs", requireAdmin("super_admin"), async (req, res, next) => {
  try {
    const f = LogQuerySchema.parse(req.query);
    const limit = f.limit ?? 100;
    const offset = f.offset ?? 0;
    let q = supabaseAdmin()
      .from("activity_log")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);
    q = applyLogFilters(q, f);
    const { data, count, error } = await q;
    if (error) throw error;
    const rows = await hydrateActors(data ?? []);
    res.json({ rows, count: count ?? rows.length, limit, offset });
  } catch (e) { next(e); }
});

// Distinct action vocabulary for the filter dropdown. Cached briefly to avoid
// scanning the table on every page load.
let actionsCache: { at: number; values: string[] } | null = null;
r.get("/activity-logs/actions", requireAdmin("super_admin"), async (_req, res, next) => {
  try {
    const now = Date.now();
    if (actionsCache && now - actionsCache.at < 60_000) {
      return res.json({ actions: actionsCache.values });
    }
    // Pull a recent window and uniq client-side; PostgREST has no DISTINCT.
    const { data, error } = await supabaseAdmin()
      .from("activity_log")
      .select("action")
      .order("created_at", { ascending: false })
      .limit(5000);
    if (error) throw error;
    const values = Array.from(new Set((data ?? []).map((r: any) => r.action).filter(Boolean))).sort();
    actionsCache = { at: now, values };
    res.json({ actions: values });
  } catch (e) { next(e); }
});

function csvCell(v: any): string {
  if (v == null) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

r.get("/activity-logs/export.csv", requireAdmin("super_admin"), async (req, res, next) => {
  try {
    const f = LogQuerySchema.parse(req.query);
    const MAX_ROWS = 50_000;
    let q = supabaseAdmin()
      .from("activity_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(MAX_ROWS);
    q = applyLogFilters(q, f);
    const { data, error } = await q;
    if (error) throw error;
    const rows = await hydrateActors(data ?? []);
    const headers = [
      "id","created_at","actor_id","actor_name","actor_email","actor_role",
      "action","target_type","target_id","method","route","status_code",
      "ip","latency_ms","meta",
    ];
    const fname = `activity-logs-${f.from ?? "all"}-${f.to ?? "now"}.csv`;
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${fname}"`);
    res.write(headers.join(",") + "\n");
    for (const r0 of rows) res.write(headers.map((h) => csvCell((r0 as any)[h])).join(",") + "\n");
    if (rows.length === MAX_ROWS) res.write(`# truncated at ${MAX_ROWS} rows — narrow the filters\n`);
    res.end();
  } catch (e) { next(e); }
});

// WhatsApp leads — anonymous/unregistered applicants via bot
r.get("/whatsapp-leads", async (_req, res, next) => {
  try {
    const { data } = await supabaseAdmin()
      .from("whatsapp_leads")
      .select("*, jobs(job_title, employers(company_name))")
      .order("created_at", { ascending: false })
      .limit(500);
    res.json({ leads: data });
  } catch (e) { next(e); }
});

// Trigger cron manually (dev/admin)
r.post("/jobs/run/:key", async (req, res, next) => {
  try {
    const { runCronByKey } = await import("../jobs");
    const result = await runCronByKey(req.params.key);
    res.json({ ok: true, result });
  } catch (e) { next(e); }
});

export default r;
