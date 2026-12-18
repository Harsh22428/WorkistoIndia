import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../lib/supabase";
import { RegisterSchema, LoginIdentifierSchema, SendOtpSchema, VerifyOtpSchema, SendEmailOtpSchema, VerifyEmailOtpSchema, ResetPasswordSchema, IndianMobileSchema, SIGNUP_ROLES, normalizeIndianMobile } from "@workisto/shared";
import { HttpError } from "../middleware/error";
import { authJwt } from "../middleware/auth";
import { sendOtp as sendOtpService, verifyOtp as verifyOtpService, assertSignupToken } from "../services/otp";
import { sendEmailOtp as sendEmailOtpService, verifyEmailOtp as verifyEmailOtpService, assertEmailToken } from "../services/emailOtp";
import { generatePartnerReferralCode, resolvePartnerReferrer } from "../services/partnerReferral";
import { recordMitraAttribution } from "../services/mitraProgram";

const r = Router();

// Free trial: every newly-registered candidate/employer gets this many credits.
const SIGNUP_FREE_CREDITS = 5;
// Free-tier employer entitlement (the advertised "Basic — Free" plan): 1 job
// post + 5 number unlocks granted at signup. Without this a new employer can't
// post at all (a job costs 9 credits, more than the signup credit bonus).
const SIGNUP_FREE_JOB_POSTS = 1;
const SIGNUP_FREE_UNLOCKS = 3; // combined candidate-database downloads (number + CV)

async function grantCandidateSignupBonus(admin: ReturnType<typeof supabaseAdmin>, userId: number) {
  const { data: cp } = await admin
    .from("candidate_profiles")
    .insert({ user_id: userId, credits: SIGNUP_FREE_CREDITS })
    .select("id")
    .single();
  if (cp?.id) {
    await admin.from("candidate_credit_ledger").insert({
      candidate_id: cp.id,
      delta: SIGNUP_FREE_CREDITS,
      reason: "signup_bonus",
    });
  }
}

// Resolve an employer referral code ("EMP<id>") to the referrer's employer id,
// verifying the referrer actually exists. Returns null for anything invalid.
async function resolveEmployerReferrer(admin: ReturnType<typeof supabaseAdmin>, code?: string): Promise<number | null> {
  if (!code) return null;
  const m = /^EMP(\d+)$/i.exec(code.trim());
  if (!m) return null;
  const refId = Number(m[1]);
  const { data: refEmp } = await admin.from("employers").select("id").eq("id", refId).maybeSingle();
  return refEmp?.id ?? null;
}

async function grantEmployerSignupBonus(
  admin: ReturnType<typeof supabaseAdmin>,
  userId: number,
  companyName: string,
  referralCode?: string,
) {
  const referredBy = await resolveEmployerReferrer(admin, referralCode);
  // v3: no spend-credits at signup. A new employer gets a small free allotment
  // (1 job post + a few candidate-database downloads) so they can try the portal
  // before buying a plan. Combined-download model: unlocks_remaining covers
  // number + CV together.
  const { data: emp } = await admin
    .from("employers")
    .insert({
      user_id: userId,
      company_name: companyName,
      job_posts_remaining: SIGNUP_FREE_JOB_POSTS,
      unlocks_remaining: SIGNUP_FREE_UNLOCKS,
      referred_by_employer: referredBy,
    })
    .select("id")
    .single();
  // Set the employer's own deterministic share code now that we have its id.
  if (emp?.id) {
    await admin.from("employers").update({ referral_code: `EMP${emp.id}` }).eq("id", emp.id);
  }
}

// Register: creates Supabase Auth user + public.users row.
// Partner referral (ref code) optionally credits commission.
r.post("/register", async (req, res, next) => {
  try {
    const input = RegisterSchema.parse(req.body);
    // Gate: the caller must have completed at least one verification within the
    // token's validity window. WhatsApp (mobile) OTP is the primary channel;
    // email OTP is the fallback used when WhatsApp delivery fails or the user
    // has no WhatsApp. We validate whichever proof(s) were supplied — each
    // assert throws 401 if its token is missing/expired/tampered or signed for
    // a different mobile/email — and require at least one to be present.
    let mobileVerified = false;
    let emailVerified = false;
    if (input.signup_token) {
      assertSignupToken(input.signup_token, input.mobile);
      mobileVerified = true;
    }
    if (input.email_token) {
      assertEmailToken(input.email_token, input.email);
      emailVerified = true;
    }
    if (!mobileVerified && !emailVerified) {
      throw new HttpError(401, "verification_required");
    }
    const admin = supabaseAdmin();

    // Reject duplicates up front with a clear, actionable message. users.email
    // and users.mobile are both UNIQUE — without this the raw Postgres error
    // ("duplicate key value violates unique constraint …") would leak to the UI.
    // Email compared case-insensitively; mobile is already E.164-normalized.
    const emailNorm = input.email.trim().toLowerCase();
    const { data: emailHit } = await admin
      .from("users").select("id").ilike("email", emailNorm).limit(1);
    if (emailHit && emailHit.length) throw new HttpError(409, "email_already_registered");
    const { data: mobileHit } = await admin
      .from("users").select("id").eq("mobile", input.mobile).limit(1);
    if (mobileHit && mobileHit.length) throw new HttpError(409, "mobile_already_registered");

    const { data: authUser, error: authErr } = await admin.auth.admin.createUser({
      email: input.email,
      password: input.password ?? Math.random().toString(36).slice(2) + "Aa1!",
      email_confirm: true,
      user_metadata: { name: input.name, role: input.role, mobile: input.mobile },
    });
    if (authErr || !authUser.user) {
      // A pre-existing auth user (e.g. orphaned by an earlier failed signup)
      // surfaces here — map it to the same friendly "already registered" error.
      const m = authErr?.message ?? "";
      if (/already|exists|registered|duplicate/i.test(m)) {
        throw new HttpError(409, "email_already_registered");
      }
      throw new HttpError(400, m || "auth_create_failed");
    }

    const { data: userRow, error: uErr } = await admin
      .from("users")
      .insert({
        auth_id: authUser.user.id,
        name: input.name,
        email: input.email,
        mobile: input.mobile,
        email_verified: emailVerified,   // true only if a valid email_token was supplied
        mobile_verified: mobileVerified, // true only if a valid signup_token (WhatsApp) was supplied
        role: input.role,
        locale: input.locale ?? "en",
        // Partner referral: a partner code (ARC→candidate, BD→employer/arc) links
        // the new user to the referrer. EMP employer codes are handled separately
        // in grantEmployerSignupBonus (employers.referred_by_employer), untouched here.
        referred_by: await resolvePartnerReferrer(
          admin,
          input.referral_code,
          input.role === "candidate" ? "candidate" : input.role === "employer" ? "employer" : "arc",
        ),
      })
      .select()
      .single();
    if (uErr) {
      // Roll back the just-created auth user so a failed insert can't orphan it
      // (which would otherwise block the user from ever retrying this email).
      await admin.auth.admin.deleteUser(authUser.user.id).catch(() => {});
      // 23505 = unique_violation — a concurrent signup won the race on email/mobile.
      if ((uErr as { code?: string }).code === "23505") {
        const dupField = /mobile/i.test(uErr.message) ? "mobile" : "email";
        throw new HttpError(409, `${dupField}_already_registered`);
      }
      throw new HttpError(400, uErr.message);
    }

    // Everything past this point can still fail (a KYC insert, a bonus grant)
    // AFTER the account itself is real. Failing the whole request here used to
    // strand the person: they couldn't re-register (email/mobile now taken →
    // 409) and, for partners, the missing arc_profiles/bd_profiles row made
    // them invisible to the admin review queue. It happened for real when
    // arc_profiles was missing a column (repaired in 0035).
    //
    // So the account is kept and the response says what still needs finishing.
    // The partner signs in and completes KYC at /partner/complete-kyc — no
    // re-registration, nothing re-typed, nothing lost.
    let setupIncomplete: { step: string; reason: string } | null = null;
    try {
      await recordMitraAttribution(input.referral_code, userRow.id, input.role);
      if (input.role === "candidate") {
        await grantCandidateSignupBonus(admin, userRow.id);
      } else if (input.role === "employer") {
        await grantEmployerSignupBonus(admin, userRow.id, input.name, input.referral_code);
      } else if (input.role === "registration_partner" && input.arc_kyc) {
        const { error: arcErr } = await admin.from("arc_profiles").insert({
          user_id: userRow.id,
          center_name: input.arc_kyc.center_name,
          address: input.arc_kyc.address,
          aadhar_number: input.arc_kyc.aadhar_number,
          aadhar_front_photo: input.arc_kyc.aadhar_front_photo,
          aadhar_back_photo: input.arc_kyc.aadhar_back_photo,
          pan_number: input.arc_kyc.pan_number,
          pan_photo: input.arc_kyc.pan_photo,
          business_reg_photo: input.arc_kyc.business_reg_photo,
          center_reg_number: input.arc_kyc.center_reg_number ?? null,
          gst_number: input.arc_kyc.gst_number || null,
        });
        if (arcErr) throw new HttpError(400, arcErr.message);
        // Auto-generate the new ARC's own referral code (NAME + 3 digits + A).
        const arcCode = await generatePartnerReferralCode(admin, input.arc_kyc.center_name || input.name, "registration_partner");
        await admin.from("users").update({ referral_code: arcCode }).eq("id", userRow.id);
      } else if (input.role === "bd_partner" && input.bd_kyc) {
        const { error: bdErr } = await admin.from("bd_profiles").insert({
          user_id: userRow.id,
          area_of_operation: input.bd_kyc.area_of_operation,
          aadhar_number: input.bd_kyc.aadhar_number,
          aadhar_front_photo: input.bd_kyc.aadhar_front_photo ?? null,
          aadhar_back_photo: input.bd_kyc.aadhar_back_photo ?? null,
          pan_number: input.bd_kyc.pan_number,
          pan_photo: input.bd_kyc.pan_photo ?? null,
          company_name: input.bd_kyc.company_name || null,
          gst_number: input.bd_kyc.gst_number || null,
          bank_account_name: input.bd_kyc.bank_account_name || null,
          bank_account_number: input.bd_kyc.bank_account_number || null,
          bank_ifsc: input.bd_kyc.bank_ifsc || null,
        });
        if (bdErr) throw new HttpError(400, bdErr.message);
        // Auto-generate the new BD partner's own referral code (NAME + 3 digits + B).
        const bdCode = await generatePartnerReferralCode(admin, input.name, "bd_partner");
        await admin.from("users").update({ referral_code: bdCode }).eq("id", userRow.id);
      }
    } catch (setupErr) {
      // Keep the account. Record why it is unfinished so the partner is routed
      // straight to the step that failed rather than shown a raw error.
      const reason = setupErr instanceof Error ? setupErr.message : String(setupErr);
      setupIncomplete = {
        step: input.role === "registration_partner" || input.role === "bd_partner" ? "kyc" : "account_setup",
        reason,
      };
      console.error("signup_setup_incomplete", { user_id: userRow.id, role: input.role, reason });
    }
    res.status(201).json({
      user: userRow,
      // Present only when something after account creation didn't finish. The
      // register page uses it to send the person to /partner/complete-kyc
      // instead of the "check your email" success screen.
      ...(setupIncomplete ? { setup_incomplete: setupIncomplete } : {}),
    });
  } catch (e) { next(e); }
});

// Resolve a login identifier (email or mobile) to the account's email.
// Mobile is matched on its trailing 10 digits so the stored format ("+9198…",
// "9198…", "098…", spaced) doesn't matter. Returns null when no match — callers
// must surface a generic "invalid credentials" so phone numbers can't be
// enumerated. Uses the service-role admin client (RLS-bypassing) deliberately,
// gated behind the password check that follows.
async function resolveLoginEmail(
  admin: ReturnType<typeof supabaseAdmin>,
  identifier: string,
): Promise<string | null> {
  const id = identifier.trim();
  if (id.includes("@")) return id.toLowerCase();

  // Preferred path: a valid Indian mobile normalizes to E.164 and matches the
  // stored value exactly (registrations are normalized + a backfill migration
  // brought legacy rows into E.164).
  const e164 = normalizeIndianMobile(id);
  if (e164) {
    const { data } = await admin.from("users").select("email").eq("mobile", e164).limit(2);
    if (data && data.length === 1) return data[0].email ?? null;
    if (data && data.length > 1) return null; // ambiguous → refuse
  }

  // Fallback for any not-yet-normalized rows: match on the trailing 10 digits.
  const digits = id.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const last10 = digits.slice(-10);
  const { data } = await admin
    .from("users")
    .select("email, mobile")
    .ilike("mobile", `%${last10}`)
    .limit(2);
  if (!data || data.length === 0) return null;
  // Guard against an ambiguous suffix match (two numbers sharing the last 10
  // digits) — treat as not found rather than logging into the wrong account.
  if (data.length > 1) return null;
  return data[0].email ?? null;
}

r.post("/login", async (req, res, next) => {
  try {
    const { identifier, password } = LoginIdentifierSchema.parse(req.body);
    const admin = supabaseAdmin();

    const email = await resolveLoginEmail(admin, identifier);
    // Same error whether the identifier is unknown or the password is wrong —
    // don't reveal which mobile/email numbers exist.
    if (!email) throw new HttpError(401, "invalid_credentials");

    // Use anon client to sign in (password grant via supabase-js)
    const { createClient } = await import("@supabase/supabase-js");
    const anon = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
    const { data, error } = await anon.auth.signInWithPassword({ email, password });
    if (error) throw new HttpError(401, "invalid_credentials");

    await admin.from("users").update({ last_login_at: new Date().toISOString() }).eq("auth_id", data.user.id);
    res.json({ session: data.session, user: data.user });
  } catch (e) { next(e); }
});

// Self-hosted OTP: WATI WhatsApp template first, Twilio SMS fallback.
// Rate-limited to 3 sends per 15 min per number; 5 verify attempts per code;
// codes expire in 5 min. See services/otp.ts.
r.post("/send-otp", async (req, res, next) => {
  try {
    const { mobile, channel } = SendOtpSchema.parse(req.body);
    const result = await sendOtpService(mobile, channel);
    res.json(result);
  } catch (e) { next(e); }
});

r.post("/verify-otp", async (req, res, next) => {
  try {
    const { mobile, otp } = VerifyOtpSchema.parse(req.body);
    const result = await verifyOtpService(mobile, otp);
    res.json(result);
  } catch (e) { next(e); }
});

// Email OTP via Resend — primary signup verification during the email-only
// launch phase. Same rate limits (3 sends / 15 min) and 5 verify attempts.
r.post("/send-email-otp", async (req, res, next) => {
  try {
    const { email, purpose } = SendEmailOtpSchema.parse(req.body);
    const result = await sendEmailOtpService(email, purpose);
    res.json(result);
  } catch (e) { next(e); }
});

r.post("/verify-email-otp", async (req, res, next) => {
  try {
    const { email, otp } = VerifyEmailOtpSchema.parse(req.body);
    const result = await verifyEmailOtpService(email, otp);
    res.json(result);
  } catch (e) { next(e); }
});

// Forgot password: the client first requests an OTP via /send-email-otp
// (purpose: "reset"), then submits the code + new password here. We re-verify
// the OTP (rate limits, attempt locking, dev bypass all reused) as proof of
// email ownership, then set the new password on the Supabase Auth user.
r.post("/reset-password", async (req, res, next) => {
  try {
    const { email, otp, password } = ResetPasswordSchema.parse(req.body);
    const normEmail = email.trim().toLowerCase();
    // Throws on a missing/expired/wrong code — consumes the code on success.
    await verifyEmailOtpService(normEmail, otp, "reset");

    const admin = supabaseAdmin();
    // Look up the auth user behind this email. Generic error when absent so the
    // reset form can't be used to enumerate which emails have accounts.
    const { data: userRow } = await admin
      .from("users")
      .select("auth_id")
      .eq("email", normEmail)
      .maybeSingle();
    if (!userRow?.auth_id) throw new HttpError(400, "reset_failed");

    const { error: updErr } = await admin.auth.admin.updateUserById(userRow.auth_id, { password });
    if (updErr) throw new HttpError(400, updErr.message);

    res.json({ ok: true });
  } catch (e) { next(e); }
});

r.post("/account-deletion/status", async (req, res, next) => {
  try {
    const { receipt } = z.object({ receipt: z.string().uuid() }).parse(req.body);
    const { data, error } = await supabaseAdmin().from("candidate_deletion_requests")
      .select("status, requested_at, completed_at").eq("receipt", receipt).maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, "deletion_request_not_found");
    res.set("Cache-Control", "no-store").json(data);
  } catch (error) { next(error); }
});

// Sync: called from the web after OAuth (Google) or first-login. Verifies the Supabase
// JWT and ensures a public.users row exists. Creates role-scoped profile rows on first sync.
r.post("/sync", async (req, res, next) => {
  try {
    const hdr = req.headers.authorization ?? "";
    const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
    if (!token) throw new HttpError(401, "missing_token");

    const admin = supabaseAdmin();
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData?.user) throw new HttpError(401, "invalid_token");
    const authUser = authData.user;
    const authId = authUser.id;
    const email = authUser.email;
    const meta = (authUser.user_metadata ?? {}) as Record<string, any>;
    // SECURITY: role is attacker-controllable (request body + OAuth metadata).
    // Only allow self-service SIGNUP_ROLES — never "admin" — to prevent
    // privilege escalation via /sync. Anything else falls back to candidate.
    const rawRole = (req.body?.role ?? meta.role ?? "candidate") as string;
    const requestedRole = (SIGNUP_ROLES as readonly string[]).includes(rawRole) ? rawRole : "candidate";
    const name = (req.body?.name ?? meta.name ?? meta.full_name ?? email?.split("@")[0] ?? "User") as string;

    const { data: existing } = await admin.from("users").select("*").eq("auth_id", authId).maybeSingle();
    if (existing) {
      const { data: refreshed } = await admin
        .from("users")
        .update({ last_login_at: new Date().toISOString() })
        .eq("auth_id", authId)
        .select()
        .single();
      return res.json({ user: refreshed ?? existing, created: false });
    }

    const { data: userRow, error: uErr } = await admin
      .from("users")
      .insert({
        auth_id: authId,
        name,
        email: email ?? `${authId}@unknown.local`,
        mobile: authUser.phone ?? null,
        role: requestedRole,
        locale: req.body?.locale ?? "en",
        // OAuth signup with a partner referral code (?ref=… passed through the
        // register form's sessionStorage) links the new user to the referrer.
        referred_by: await resolvePartnerReferrer(
          admin,
          req.body?.referral_code,
          requestedRole === "candidate" ? "candidate" : requestedRole === "employer" ? "employer" : "arc",
        ),
      })
      .select()
      .single();
    if (uErr) throw new HttpError(400, uErr.message);

    if (typeof req.body?.referral_code === "string") {
      await recordMitraAttribution(req.body.referral_code, userRow.id, requestedRole).catch(() => {
        console.error("mitra_referral_attribution_failed", { userId: userRow.id });
      });
    }
    if (requestedRole === "candidate") {
      await grantCandidateSignupBonus(admin, userRow.id);
    } else if (requestedRole === "employer") {
      await grantEmployerSignupBonus(admin, userRow.id, name);
    }
    res.status(201).json({ user: userRow, created: true });
  } catch (e) { next(e); }
});

// Attach a freshly OTP-verified mobile to the CURRENTLY LOGGED-IN user.
// This is the Google-signup path: /register never runs for them, so their
// users row has no mobile until now. The signup_token (from /verify-otp) is
// the proof that the caller just verified this exact mobile over WhatsApp —
// without it, anyone could claim any number on their account.
r.post("/attach-mobile", authJwt, async (req, res, next) => {
  try {
    const { mobile, signup_token } = z
      .object({ mobile: IndianMobileSchema, signup_token: z.string().min(10) })
      .parse(req.body);
    assertSignupToken(signup_token, mobile);

    const admin = supabaseAdmin();
    const { data: updated, error: uErr } = await admin
      .from("users")
      .update({ mobile, mobile_verified: true })
      .eq("id", req.user!.id)
      .select()
      .single();
    if (uErr) {
      // UNIQUE(users.mobile) violation — this number already belongs to a
      // different account.
      if ((uErr as { code?: string }).code === "23505") throw new HttpError(409, "mobile_already_registered");
      throw new HttpError(400, uErr.message);
    }
    res.json({ user: updated });
  } catch (e) { next(e); }
});

// Mark the current user's mobile as verified. The client must have already
// completed Supabase phone OTP (signInWithOtp + verifyOtp for new accounts,
// or updateUser({phone}) + verifyOtp(type:'phone_change') for Google users).
// We read the verified phone from auth.users and copy it onto public.users.
r.post("/mark-mobile-verified", async (req, res, next) => {
  try {
    const hdr = req.headers.authorization ?? "";
    const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
    if (!token) throw new HttpError(401, "missing_token");

    const admin = supabaseAdmin();
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData?.user) throw new HttpError(401, "invalid_token");

    const phone = authData.user.phone;
    if (!phone) throw new HttpError(400, "phone_not_confirmed");

    const { data: updated, error: uErr } = await admin
      .from("users")
      .update({ mobile: phone, mobile_verified: true })
      .eq("auth_id", authData.user.id)
      .select()
      .single();
    if (uErr) throw new HttpError(400, uErr.message);
    res.json({ user: updated });
  } catch (e) { next(e); }
});

// Fetch + edit the current user's basic details (name, locale).
// Email and mobile changes are out of scope here — they need their own OTP/confirm
// flows (mobile uses /verify-phone, email change is deferred).
r.get("/me", authJwt, async (req, res, next) => {
  try {
    const admin = supabaseAdmin();
    const { data, error } = await admin
      .from("users")
      .select("id, name, email, mobile, mobile_verified, role, locale")
      .eq("id", req.user!.id)
      .single();
    if (error || !data) throw new HttpError(404, "user_not_found");
    res.json({ user: data });
  } catch (e) { next(e); }
});

const UpdateMeSchema = z.object({
  name: z.string().min(2).max(255).optional(),
  locale: z.enum(["en", "hi"]).optional(),
});

r.patch("/me", authJwt, async (req, res, next) => {
  try {
    const input = UpdateMeSchema.parse(req.body);
    if (Object.keys(input).length === 0) throw new HttpError(400, "no_fields");
    const admin = supabaseAdmin();
    const { data, error } = await admin
      .from("users")
      .update(input)
      .eq("id", req.user!.id)
      .select("id, name, email, mobile, mobile_verified, role, locale")
      .single();
    if (error) throw new HttpError(400, error.message);
    res.json({ user: data });
  } catch (e) { next(e); }
});

r.post("/logout", async (_req, res) => res.json({ ok: true }));

export default r;
