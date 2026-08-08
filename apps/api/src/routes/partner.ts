import { Router } from "express";
import { authJwt, requireRole } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import { HttpError } from "../middleware/error";
import {
  PartnerRegisterCandidateSchema,
  PartnerEmployerLeadSchema,
  PartnerWithdrawSchema,
  ArcKycDraftSchema,
  BdKycDraftSchema,
} from "@workisto/shared";
import { assertSignupToken } from "../services/otp";
import { assertEmailToken } from "../services/emailOtp";
import {
  loadPartnerKyc,
  partnerKycTable,
  missingKycFields,
  redactKycPhotos,
  PARTNER_WRITABLE,
  type PartnerRole,
} from "../services/partnerKyc";
import { generatePartnerReferralCode } from "../services/partnerReferral";

const r = Router();
r.use(authJwt, requireRole("registration_partner", "bd_partner"));

r.get("/dashboard", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const [
      { count: candidates },
      { count: employers },
      { count: arcsReferred },
      { count: employerLeads },
      { count: placements },
      commQ,
      meQ,
      kycQ,
    ] = await Promise.all([
      admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", req.user!.id).eq("role", "candidate"),
      admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", req.user!.id).eq("role", "employer"),
      admin.from("users").select("*", { count: "exact", head: true }).eq("referred_by", req.user!.id).eq("role", "registration_partner"),
      admin.from("activity_log").select("*", { count: "exact", head: true }).eq("actor_id", req.user!.id).eq("action", "partner.employer_lead"),
      admin.from("partner_commissions").select("*", { count: "exact", head: true }).eq("partner_id", req.user!.id).eq("event_type", "placement"),
      admin.from("partner_commissions").select("amount, status").eq("partner_id", req.user!.id),
      admin.from("users").select("referral_code").eq("id", req.user!.id).single(),
      loadPartnerKyc(admin, req.user!.id, req.user!.role as PartnerRole),
    ]);
    const earned = (commQ.data ?? []).reduce((s: number, c: any) => s + Number(c.amount), 0);
    const pending = (commQ.data ?? []).filter((c: any) => c.status === "pending").reduce((s: number, c: any) => s + Number(c.amount), 0);
    res.json({
      candidates_registered: candidates,
      employers_added: employers,
      arcs_referred: arcsReferred,
      employer_leads_submitted: employerLeads,
      placements,
      commission_earned: earned,
      pending_balance: pending,
      referral_code: meQ.data?.referral_code ?? null,
      role: req.user!.role,
      // Drives the "finish your KYC" banner. A partner whose signup failed
      // part-way lands here with kyc_complete false instead of a dead end.
      kyc_complete: kycQ.complete,
      kyc_missing: kycQ.missing,
      // Referral earning only starts once an admin has verified the partner,
      // so the dashboard hides the code and link until then — an unverified
      // centre handing out a code would be collecting signups it can't be paid
      // for, and the code itself may not survive a rejected application.
      verification_status: kycQ.profile?.verification_status ?? "pending",
      // ARC only: the one-time ₹299 activation fee. NULL until an admin
      // confirms the UPI payment against the bank statement.
      activation_paid: Boolean(kycQ.profile?.activation_paid_at),
    });
  } catch (e) { next(e); }
});

// ── Resumable KYC ───────────────────────────────────────────────────────────
// Partner-facing view of their own KYC row: what is filled, what is still
// missing. Photos come back as has_* booleans rather than megabytes of base64.
r.get("/kyc", async (req, res, next) => {
  try {
    const role = req.user!.role as PartnerRole;
    const state = await loadPartnerKyc(supabaseAdmin(), req.user!.id, role);
    res.json({
      role,
      complete: state.complete,
      missing: state.missing,
      profile_missing: state.profile_missing,
      kyc: redactKycPhotos(state.profile),
      // Once an admin has verified the partner, the documents are frozen —
      // changing them would invalidate a review that already happened.
      editable: state.profile?.verification_status !== "verified",
    });
  } catch (e) { next(e); }
});

// Save KYC progress. Accepts a partial payload and merges it into the existing
// row (creating the row when signup never got that far), so a partner can fill
// in what they have, leave, and pick up exactly where they left off. The row is
// marked submitted only once every required field is present.
r.post("/kyc", async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const role = req.user!.role as PartnerRole;
    const isArc = role === "registration_partner";
    const input = (isArc ? ArcKycDraftSchema : BdKycDraftSchema).parse(req.body) as Record<string, any>;

    const state = await loadPartnerKyc(admin, req.user!.id, role);
    if (state.profile?.verification_status === "verified") {
      throw new HttpError(409, "kyc_already_verified");
    }

    // Only ever write partner-owned fields, and only ones actually supplied —
    // an omitted key must leave the stored value alone, not blank it out.
    const patch: Record<string, any> = {};
    for (const field of PARTNER_WRITABLE[role]) {
      const v = input[field];
      if (v === undefined) continue;
      // Optional fields are sent as "" when cleared; store NULL for those.
      patch[field] = typeof v === "string" && v.trim() === "" ? null : v;
    }

    const merged = { ...(state.profile ?? {}), ...patch };
    const nowComplete = missingKycFields(role, merged).length === 0;
    // Only stamp submission the first time the set becomes complete, so a later
    // correction doesn't reset the queue position.
    if (nowComplete && !state.profile?.kyc_submitted_at) patch.kyc_submitted_at = new Date().toISOString();
    // A partner fixing a rejected application goes back into the pending queue.
    if (nowComplete && state.profile?.verification_status === "rejected") {
      patch.verification_status = "pending";
      patch.rejection_reason = null;
    }

    const table = partnerKycTable(role);
    if (state.profile) {
      const { error } = await admin.from(table).update(patch).eq("user_id", req.user!.id);
      if (error) throw new HttpError(400, error.message);
    } else {
      const { error } = await admin.from(table).insert({ user_id: req.user!.id, ...patch });
      if (error) throw new HttpError(400, error.message);
    }

    // A partner whose signup died before this step never got their own referral
    // code. Backfill it here so finishing KYC always leaves a usable account.
    const { data: me } = await admin.from("users").select("name, referral_code").eq("id", req.user!.id).maybeSingle();
    let referralCode = me?.referral_code ?? null;
    if (!referralCode) {
      referralCode = await generatePartnerReferralCode(admin, merged.center_name || me?.name || "", role);
      await admin.from("users").update({ referral_code: referralCode }).eq("id", req.user!.id);
    }

    const after = await loadPartnerKyc(admin, req.user!.id, role);
    res.json({
      complete: after.complete,
      missing: after.missing,
      referral_code: referralCode,
    });
  } catch (e) { next(e); }
});

r.post("/register-candidate", async (req, res, next) => {
  try {
    if (req.user!.role !== "registration_partner") {
      throw new HttpError(403, "forbidden");
    }
    const input = PartnerRegisterCandidateSchema.parse(req.body);
    // The candidate's mobile (WhatsApp OTP) or email must be verified before a
    // partner can register them — mirrors the self-signup guard in auth.ts.
    if (input.signup_token) assertSignupToken(input.signup_token, input.mobile);
    else if (input.email_token) assertEmailToken(input.email_token, input.email);
    else throw new HttpError(401, "verification_required");
    const admin = supabaseAdmin();

    // Reject duplicates up front with a clear, actionable message. users.email
    // and users.mobile are UNIQUE — without this the raw Postgres error would
    // surface as a 500 (internal_error) to the partner.
    const emailNorm = input.email.trim().toLowerCase();
    const { data: emailHit } = await admin.from("users").select("id").ilike("email", emailNorm).limit(1);
    if (emailHit && emailHit.length) throw new HttpError(409, "email_already_registered");
    const { data: mobileHit } = await admin.from("users").select("id").eq("mobile", input.mobile).limit(1);
    if (mobileHit && mobileHit.length) throw new HttpError(409, "mobile_already_registered");

    const { data: authUser, error: authErr } = await admin.auth.admin.createUser({
      email: input.email, phone: input.mobile, email_confirm: true,
      password: input.password,
      user_metadata: { name: input.name, role: "candidate" },
    });
    if (authErr || !authUser.user) {
      const m = authErr?.message ?? "";
      if (/already|exists|registered|duplicate/i.test(m)) {
        throw new HttpError(409, /phone|mobile/i.test(m) ? "mobile_already_registered" : "email_already_registered");
      }
      throw new HttpError(400, m || "auth_create_failed");
    }

    const { data: user, error: uErr } = await admin.from("users").insert({
      auth_id: authUser.user.id, name: input.name, email: input.email, mobile: input.mobile,
      role: "candidate", referred_by: req.user!.id,
    }).select().single();
    if (uErr || !user) {
      // Roll back the just-created auth user so a failed insert can't orphan it.
      await admin.auth.admin.deleteUser(authUser.user.id).catch(() => {});
      if ((uErr as { code?: string })?.code === "23505") {
        throw new HttpError(409, /mobile/i.test(uErr!.message) ? "mobile_already_registered" : "email_already_registered");
      }
      throw new HttpError(400, uErr?.message || "user_create_failed");
    }
    const { data: cp } = await admin.from("candidate_profiles").insert({
      user_id: user!.id, skills: input.skills, current_location: input.location, credits: 5,
    }).select("id").single();
    if (cp?.id) {
      await admin.from("candidate_credit_ledger").insert({
        candidate_id: cp.id, delta: 5, reason: "signup_bonus",
      });
    }
    // Reward: 1 point per candidate registration (redeemable for gifts). Points
    // are tracked in partner_commissions with amount = point count.
    await admin.from("partner_commissions").insert({
      partner_id: req.user!.id, event_type: "candidate_registration",
      reference_id: user!.id, amount: 1, status: "pending",
    });
    res.status(201).json({ user });
  } catch (e) { next(e); }
});

r.post("/add-employer-lead", async (req, res, next) => {
  try {
    if (req.user!.role !== "bd_partner") {
      throw new HttpError(403, "forbidden");
    }
    const input = PartnerEmployerLeadSchema.parse(req.body);
    // Employer leads land in the unified activity_log so the /superadmin ARC
    // oversight screen sees them (previously written to admin_activity_log and
    // invisible to the superadmin console).
    const { data } = await supabaseAdmin().from("activity_log").insert({
      actor_id: req.user!.id, actor_role: req.user!.role, action: "partner.employer_lead",
      target_type: "lead", meta: input,
    }).select().single();
    res.status(201).json({ lead: data });
  } catch (e) { next(e); }
});

r.get("/commissions", async (req, res, next) => {
  try {
    const { data } = await supabaseAdmin().from("partner_commissions").select("*").eq("partner_id", req.user!.id).order("created_at", { ascending: false });
    res.json({ commissions: data });
  } catch (e) { next(e); }
});

r.post("/withdraw", async (req, res, next) => {
  try {
    const input = PartnerWithdrawSchema.parse(req.body);
    const admin = supabaseAdmin();

    // Server-side balance guard: a partner may never request more than
    // (total commissions earned − payouts already requested/approved/paid).
    // Without this, the amount is fully client-controlled — a partner could
    // request an arbitrary payout. The admin approval step is a backstop, not
    // a substitute for this check.
    const [commQ, payoutQ] = await Promise.all([
      admin.from("partner_commissions").select("amount").eq("partner_id", req.user!.id),
      admin.from("partner_payouts").select("amount, status").eq("partner_id", req.user!.id),
    ]);
    const earned = (commQ.data ?? []).reduce((s: number, c: any) => s + Number(c.amount), 0);
    const drawn = (payoutQ.data ?? [])
      .filter((p: any) => p.status !== "rejected")
      .reduce((s: number, p: any) => s + Number(p.amount), 0);
    const available = earned - drawn;

    if (input.amount <= 0) throw new HttpError(400, "invalid_amount");
    if (input.amount > available) throw new HttpError(400, "insufficient_balance");

    const { data } = await admin.from("partner_payouts").insert({
      partner_id: req.user!.id, amount: input.amount, bank_details: input.bank_details,
    }).select().single();
    res.status(201).json({ payout: data });
  } catch (e) { next(e); }
});

export default r;
