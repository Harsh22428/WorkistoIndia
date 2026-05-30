import { Router } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { RegisterSchema, LoginSchema, SendOtpSchema, VerifyOtpSchema } from "@workisto/shared";
import { HttpError } from "../middleware/error";

const r = Router();

// Free trial: every newly-registered candidate/employer gets this many credits.
const SIGNUP_FREE_CREDITS = 5;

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
    .insert({ user_id: userId, company_name: companyName, credits: SIGNUP_FREE_CREDITS })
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

// OTP via Supabase phone auth (sends SMS through configured provider)
r.post("/send-otp", async (req, res, next) => {
  try {
    const { mobile } = SendOtpSchema.parse(req.body);
    const { createClient } = await import("@supabase/supabase-js");
    const anon = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
    const { error } = await anon.auth.signInWithOtp({ phone: mobile });
    if (error) throw new HttpError(400, error.message);
    res.json({ sent: true });
  } catch (e) { next(e); }
});

r.post("/verify-otp", async (req, res, next) => {
  try {
    const { mobile, otp } = VerifyOtpSchema.parse(req.body);
    const { createClient } = await import("@supabase/supabase-js");
    const anon = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!);
    const { data, error } = await anon.auth.verifyOtp({ phone: mobile, token: otp, type: "sms" });
    if (error) throw new HttpError(400, error.message);
    res.json({ session: data.session, user: data.user });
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
    const requestedRole = (req.body?.role ?? meta.role ?? "candidate") as string;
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

r.post("/logout", async (_req, res) => res.json({ ok: true }));

export default r;
