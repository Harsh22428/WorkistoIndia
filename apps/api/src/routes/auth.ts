import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../lib/supabase";
import { RegisterSchema, LoginSchema, SendOtpSchema, VerifyOtpSchema, SendEmailOtpSchema, VerifyEmailOtpSchema, SIGNUP_ROLES } from "@workisto/shared";
import { HttpError } from "../middleware/error";
import { authJwt } from "../middleware/auth";
import { sendOtp as sendOtpService, verifyOtp as verifyOtpService, assertSignupToken } from "../services/otp";
import { sendEmailOtp as sendEmailOtpService, verifyEmailOtp as verifyEmailOtpService, assertEmailToken } from "../services/emailOtp";

const r = Router();

// Free trial: every newly-registered candidate/employer gets this many credits.
const SIGNUP_FREE_CREDITS = 5;
// Free-tier employer entitlement (the advertised "Basic — Free" plan): 1 job
// post + 5 number unlocks granted at signup. Without this a new employer can't
// post at all (a job costs 9 credits, more than the signup credit bonus).
const SIGNUP_FREE_JOB_POSTS = 1;
const SIGNUP_FREE_UNLOCKS = 5;

// Launch toggle: while WhatsApp Business verification is pending we verify only
// email (Resend). Set REQUIRE_MOBILE_OTP=true to additionally require mobile OTP
// once the WhatsApp/SMS provider is live — no code change needed.
function requireMobileOtp(): boolean {
  return (process.env.REQUIRE_MOBILE_OTP ?? "false").toLowerCase() === "true";
}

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

async function grantEmployerSignupBonus(admin: ReturnType<typeof supabaseAdmin>, userId: number, companyName: string) {
  const { data: emp } = await admin
    .from("employers")
    .insert({
      user_id: userId,
      company_name: companyName,
      credits: SIGNUP_FREE_CREDITS,
      job_posts_remaining: SIGNUP_FREE_JOB_POSTS,
      unlocks_remaining: SIGNUP_FREE_UNLOCKS,
    })
    .select("id")
    .single();
  if (emp?.id) {
    await admin.from("employer_credit_ledger").insert({
      employer_id: emp.id,
      delta: SIGNUP_FREE_CREDITS,
      reason: "signup_bonus",
    });
  }
}

// Register: creates Supabase Auth user + public.users row.
// Partner referral (ref code) optionally credits commission.
r.post("/register", async (req, res, next) => {
  try {
    const input = RegisterSchema.parse(req.body);
    // Gate: caller must have completed EMAIL verification within the last 15
    // minutes for THIS email. Throws 401 otherwise.
    assertEmailToken(input.email_token, input.email);
    // Mobile OTP is an additional gate only when REQUIRE_MOBILE_OTP is enabled
    // (off during the email-only launch phase).
    const mobileVerified = requireMobileOtp();
    if (mobileVerified) assertSignupToken(input.signup_token, input.mobile);
    const admin = supabaseAdmin();

    const { data: authUser, error: authErr } = await admin.auth.admin.createUser({
      email: input.email,
      password: input.password ?? Math.random().toString(36).slice(2) + "Aa1!",
      email_confirm: true,
      user_metadata: { name: input.name, role: input.role, mobile: input.mobile },
    });
    if (authErr || !authUser.user) throw new HttpError(400, authErr?.message ?? "auth_create_failed");

    const { data: userRow, error: uErr } = await admin
      .from("users")
      .insert({
        auth_id: authUser.user.id,
        name: input.name,
        email: input.email,
        mobile: input.mobile,
        email_verified: true,         // email_token is the proof — asserted above
        mobile_verified: mobileVerified, // true only when REQUIRE_MOBILE_OTP gated it
        role: input.role,
        locale: input.locale ?? "en",
      })
      .select()
      .single();
    if (uErr) throw new HttpError(400, uErr.message);

    if (input.role === "candidate") {
      await grantCandidateSignupBonus(admin, userRow.id);
    } else if (input.role === "employer") {
      await grantEmployerSignupBonus(admin, userRow.id, input.name);
    } else if (input.role === "registration_partner" && input.arc_kyc) {
      const { error: arcErr } = await admin.from("arc_profiles").insert({
        user_id: userRow.id,
        center_name: input.arc_kyc.center_name,
        address: input.arc_kyc.address,
        aadhar_number: input.arc_kyc.aadhar_number,
        center_reg_number: input.arc_kyc.center_reg_number ?? null,
        gst_number: input.arc_kyc.gst_number || null,
        center_photo: input.arc_kyc.center_photo ?? null,
      });
      if (arcErr) throw new HttpError(400, arcErr.message);
    }
    res.status(201).json({ user: userRow });
  } catch (e) { next(e); }
});

r.post("/login", async (req, res, next) => {
  try {
    const { email, password } = LoginSchema.parse(req.body);
    const admin = supabaseAdmin();
    // Use anon client to sign in (password grant via supabase-js)
    const { createClient } = await import("@supabase/supabase-js");
    const anon = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
    const { data, error } = await anon.auth.signInWithPassword({ email, password });
    if (error) throw new HttpError(401, error.message);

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
    const { email } = SendEmailOtpSchema.parse(req.body);
    const result = await sendEmailOtpService(email);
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
      })
      .select()
      .single();
    if (uErr) throw new HttpError(400, uErr.message);

    if (requestedRole === "candidate") {
      await grantCandidateSignupBonus(admin, userRow.id);
    } else if (requestedRole === "employer") {
      await grantEmployerSignupBonus(admin, userRow.id, name);
    }
    res.status(201).json({ user: userRow, created: true });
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
