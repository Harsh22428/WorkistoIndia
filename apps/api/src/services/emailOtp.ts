import crypto from "crypto";
import jwt from "jsonwebtoken";
import { supabaseAdmin } from "../lib/supabase";
import { resendClient, resendFrom } from "../lib/resend";
import { HttpError } from "../middleware/error";

// Email OTP for signup verification — mirrors services/otp.ts (mobile) but
// keyed by email and delivered via Resend. Used as the PRIMARY signup gate
// during the email-only launch phase while WhatsApp Business verification is
// pending. See REQUIRE_MOBILE_OTP in routes/auth.ts for re-enabling mobile.

const CODE_TTL_SECONDS = 10 * 60;        // email codes live a little longer than SMS
const MAX_VERIFY_ATTEMPTS = 5;
const MAX_SENDS_PER_WINDOW = 3;
const SEND_WINDOW_MINUTES = 15;
const EMAIL_TOKEN_TTL = "15m";           // window between email verify and /register
const EMAIL_TOKEN_PURPOSE = "signup_email_verified";

// Dev-only bypass: when NODE_ENV=development, submitting this exact code to
// /verify-email-otp succeeds without checking the DB. Lets local testing
// proceed before a Resend key / verified domain is set up. Hard-gated on
// NODE_ENV — no effect in staging or production regardless of env vars.
function isDevBypassEnabled(): boolean {
  return process.env.NODE_ENV === "development";
}
function devBypassCode(): string {
  return process.env.OTP_DEV_BYPASS_CODE ?? "123456";
}

function pepper(): string {
  // Same server-side secret used for mobile OTP — mixed into the hash so a DB
  // leak alone can't brute-force the tiny 6-digit space.
  // In production require a dedicated OTP_PEPPER (no weak SUPABASE_JWT_SECRET
  // fallback) — the same secret signs the email_token gating /register.
  const p = process.env.OTP_PEPPER ?? (process.env.NODE_ENV !== "production" ? process.env.SUPABASE_JWT_SECRET : undefined);
  if (!p) throw new Error("OTP_PEPPER must be set");
  return p;
}

// Emails are case-insensitive for the local part in practice and the domain
// always is — normalize so "User@X.com" and "user@x.com" share rate limits and
// codes.
function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashCode(email: string, code: string): string {
  return crypto.createHash("sha256").update(`${pepper()}:${email}:${code}`).digest("hex");
}

function generateCode(): string {
  // 100000..999999 — uniform, no leading zero so length is always 6.
  return String(crypto.randomInt(100000, 1000000));
}

function timingSafeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

// Signup verifies a new email; reset proves ownership before a password change.
// Codes are bound to the purpose for which they were issued.
export type EmailOtpPurpose = "signup" | "reset" | "deletion";

async function sendViaResend(to: string, code: string, purpose: EmailOtpPurpose): Promise<boolean> {
  const client = await resendClient();
  if (!client) return false; // RESEND_API_KEY unset — caller handles dev fallback
  const content = {
    signup: { heading: "Verify your email", intro: "Use this code to finish creating your Jobodaya account.", subject: "verification code" },
    reset: { heading: "Reset your password", intro: "Use this code to reset your Jobodaya password.", subject: "password reset code" },
    deletion: { heading: "Confirm account deletion", intro: "Use this code to request deletion of your Jobodaya account.", subject: "account deletion code" },
  }[purpose];
  const { heading, intro, subject: subjectTail } = content;
  try {
    const { error } = await client.emails.send({
      from: resendFrom(),
      to,
      subject: `${code} is your Jobodaya ${subjectTail}`,
      text:
        `Your Jobodaya ${subjectTail} is ${code}.\n\n` +
        `It expires in 10 minutes. Do not share this code with anyone.\n\n` +
        `If you didn't request this, you can ignore this email.`,
      html:
        `<div style="font-family:system-ui,Segoe UI,Roboto,Arial,sans-serif;max-width:440px;margin:0 auto;padding:24px;color:#111">` +
        `<h2 style="margin:0 0 8px">${heading}</h2>` +
        `<p style="margin:0 0 20px;color:#555">${intro}</p>` +
        `<div style="font-size:32px;font-weight:700;letter-spacing:8px;background:#f4f4f5;border-radius:12px;padding:16px;text-align:center">${code}</div>` +
        `<p style="margin:20px 0 0;color:#888;font-size:13px">This code expires in 10 minutes. Don't share it with anyone.</p>` +
        `</div>`,
    });
    if (error) {
      console.error("[email-otp] resend send failed:", error);
      return false;
    }
    return true;
  } catch (e) {
    console.error("[email-otp] resend send error:", (e as any)?.message ?? e);
    return false;
  }
}

/**
 * Generate and email an OTP to `email` via Resend.
 * Rate-limited to 3 sends per 15-minute window per email.
 */
export async function sendEmailOtp(emailRaw: string, purpose: EmailOtpPurpose = "signup"): Promise<{ sent: true }> {
  const email = normalizeEmail(emailRaw);
  const admin = supabaseAdmin();
  const windowStart = new Date(Date.now() - SEND_WINDOW_MINUTES * 60 * 1000).toISOString();

  const { count } = await admin
    .from("email_otp_codes")
    .select("id", { count: "exact", head: true })
    .eq("email", email)
    .gte("created_at", windowStart);

  if ((count ?? 0) >= MAX_SENDS_PER_WINDOW) {
    throw new HttpError(429, "otp_rate_limited");
  }

  const code = generateCode();
  const code_hash = hashCode(email, code);
  const expires_at = new Date(Date.now() + CODE_TTL_SECONDS * 1000).toISOString();

  const ok = await sendViaResend(email, code, purpose);
  if (!ok) {
    if (process.env.NODE_ENV === "development") {
      console.log(`[email-otp] DEV fallback — code for ${email}: ${code}`);
    } else {
      throw new HttpError(502, "otp_delivery_failed");
    }
  }

  const { error: insErr } = await admin
    .from("email_otp_codes")
    .insert({ email, code_hash, expires_at, purpose });
  if (insErr) {
    console.error("[email-otp] persist failed:", insErr.message, insErr.details, insErr.hint);
    throw new HttpError(500, "otp_persist_failed");
  }

  return { sent: true };
}

/**
 * Verify an email_token issued by verifyEmailOtp(). Throws if the token is
 * missing, tampered, expired, has the wrong purpose, or its email does not
 * match the email the caller is registering. /register calls this so no
 * account can be created without a recent email verification.
 */
export function assertEmailToken(token: string | undefined, emailRaw: string): void {
  const email = normalizeEmail(emailRaw);
  if (!token) throw new HttpError(401, "email_token_required");
  let decoded: any;
  try {
    decoded = jwt.verify(token, pepper());
  } catch (e: any) {
    if (e?.name === "TokenExpiredError") throw new HttpError(401, "email_token_expired");
    throw new HttpError(401, "email_token_invalid");
  }
  if (decoded?.purpose !== EMAIL_TOKEN_PURPOSE) {
    throw new HttpError(401, "email_token_invalid");
  }
  if (decoded?.email !== email) {
    throw new HttpError(401, "email_token_mismatch");
  }
}

/**
 * Verify `code` against the most recent unconsumed OTP for `email`.
 * Increments attempts on mismatch; locks after MAX_VERIFY_ATTEMPTS.
 * On success: marks the row consumed, flips users.email_verified for any
 * existing user with this email, and returns a 15-minute email_token the
 * client must pass to /register.
 */
export async function verifyEmailOtp(
  emailRaw: string,
  code: string,
  purpose: EmailOtpPurpose = "signup",
): Promise<{ verified: true; email_token: string }> {
  const email = normalizeEmail(emailRaw);
  const admin = supabaseAdmin();
  const tokenPurpose = purpose === "signup" ? EMAIL_TOKEN_PURPOSE : `${purpose}_email_verified`;

  // Dev bypass: short-circuit when running locally and the caller submits the
  // configured bypass code. Still flips email_verified and issues a real token.
  if (purpose !== "deletion" && isDevBypassEnabled() && code === devBypassCode()) {
    console.warn(`[email-otp] DEV BYPASS used — email=${email}`);
    await admin.from("users").update({ email_verified: true }).eq("email", email);
    const email_token = jwt.sign(
      { email, purpose: tokenPurpose },
      pepper(),
      { expiresIn: EMAIL_TOKEN_TTL },
    );
    return { verified: true, email_token };
  }

  const { data: row, error } = await admin
    .from("email_otp_codes")
    .select("*")
    .eq("email", email)
    .eq("purpose", purpose)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new HttpError(500, "otp_lookup_failed");
  if (!row || row.consumed_at) throw new HttpError(400, "otp_not_found");

  if (new Date(row.expires_at).getTime() < Date.now()) {
    throw new HttpError(400, "otp_expired");
  }
  if (row.attempts >= MAX_VERIFY_ATTEMPTS) {
    throw new HttpError(429, "otp_attempts_exceeded");
  }

  const timestamp = new Date().toISOString();
  const { data: claimed, error: claimError } = await admin
    .from("email_otp_codes")
    .update({ attempts: row.attempts + 1 })
    .eq("id", row.id)
    .eq("attempts", row.attempts)
    .is("consumed_at", null)
    .gt("expires_at", timestamp)
    .select("id")
    .maybeSingle();
  if (claimError) throw new HttpError(500, "otp_lookup_failed");
  if (!claimed || !timingSafeEqualHex(row.code_hash, hashCode(email, code))) throw new HttpError(400, "otp_invalid");

  const { data: consumed, error: consumeError } = await admin
    .from("email_otp_codes")
    .update({ consumed_at: timestamp })
    .eq("id", row.id)
    .is("consumed_at", null)
    .select("id")
    .maybeSingle();
  if (consumeError) throw new HttpError(500, "otp_lookup_failed");
  if (!consumed) throw new HttpError(400, "otp_not_found");

  // Flip email_verified on any existing public.users row with this email.
  await admin.from("users").update({ email_verified: true }).eq("email", email);

  const email_token = jwt.sign(
    { email, purpose: tokenPurpose },
    pepper(),
    { expiresIn: EMAIL_TOKEN_TTL },
  );

  return { verified: true, email_token };
}

/**
 * Daily janitor — deletes email OTP rows older than 24 hours. Codes live 10
 * minutes, so 24-hour-old rows are guaranteed expired or consumed.
 */
export async function cleanupExpiredEmailOtps(): Promise<{ deleted: number }> {
  const admin = supabaseAdmin();
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { error, count } = await admin
    .from("email_otp_codes")
    .delete({ count: "exact" })
    .lt("created_at", cutoff);
  if (error) throw new Error(`email otp cleanup failed: ${error.message}`);
  return { deleted: count ?? 0 };
}
