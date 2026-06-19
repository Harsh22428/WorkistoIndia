import crypto from "crypto";
import jwt from "jsonwebtoken";
import { supabaseAdmin } from "../lib/supabase";
import { HttpError } from "../middleware/error";

const CODE_TTL_SECONDS = 5 * 60;
const MAX_VERIFY_ATTEMPTS = 5;
const MAX_SENDS_PER_WINDOW = 3;
const SEND_WINDOW_MINUTES = 15;
const SIGNUP_TOKEN_TTL = "10m";        // window between OTP verify and /register
const SIGNUP_TOKEN_PURPOSE = "signup_mobile_verified";

// Dev-only bypass: when NODE_ENV=development, submitting this exact code to
// /verify-otp succeeds without checking the DB. Lets local testing proceed
// while WhatsApp / voice credentials are being set up. Hard-gated on
// NODE_ENV — has no effect in staging or production regardless of env vars.
function isDevBypassEnabled(): boolean {
  return process.env.NODE_ENV === "development";
}
function devBypassCode(): string {
  return process.env.OTP_DEV_BYPASS_CODE ?? "123456";
}

function pepper(): string {
  // OTP_PEPPER is a server-side secret mixed into the hash so a DB leak
  // alone can't be brute-forced (6-digit space is tiny). Falls back to
  // SUPABASE_JWT_SECRET so misconfigured envs still get *some* peppering,
  // but you should set OTP_PEPPER explicitly in production.
  // In production require a dedicated OTP_PEPPER — never fall back to
  // SUPABASE_JWT_SECRET. It can be a weak/legacy shared secret, and reusing it
  // to sign signup tokens would let anyone who knows it forge them.
  const p = process.env.OTP_PEPPER ?? (process.env.NODE_ENV !== "production" ? process.env.SUPABASE_JWT_SECRET : undefined);
  if (!p) throw new Error("OTP_PEPPER must be set");
  return p;
}

function hashCode(mobile: string, code: string): string {
  return crypto.createHash("sha256").update(`${pepper()}:${mobile}:${code}`).digest("hex");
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

async function sendViaMetaCloudApi(to: string, code: string): Promise<boolean> {
  const phoneNumberId = process.env.META_WA_PHONE_NUMBER_ID;
  const token = process.env.META_WA_ACCESS_TOKEN;
  const template = process.env.META_WA_TEMPLATE_NAME ?? "otp";
  const lang = process.env.META_WA_TEMPLATE_LANG ?? "en";
  if (!phoneNumberId || !token) return false;
  try {
    // Meta requires an authentication-category template pre-approved in
    // Business Manager. Body has one variable (the code); the button (if any)
    // is a URL/copy-code button — its parameter is supplied separately.
    // https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages
    const payload = {
      messaging_product: "whatsapp",
      to: to.replace(/^\+/, ""),
      type: "template",
      template: {
        name: template,
        language: { code: lang },
        components: [
          { type: "body", parameters: [{ type: "text", text: code }] },
          // Required for authentication templates with a copy-code button.
          {
            type: "button",
            sub_type: "url",
            index: "0",
            parameters: [{ type: "text", text: code }],
          },
        ],
      },
    };
    const resp = await fetch(`https://graph.facebook.com/v20.0/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      console.error("[otp] meta cloud api send failed:", resp.status, await resp.text());
      return false;
    }
    return true;
  } catch (e) {
    console.error("[otp] meta cloud api send error:", (e as any)?.message ?? e);
    return false;
  }
}

async function sendViaWhatsApp(to: string, code: string): Promise<boolean> {
  const provider = process.env.WHATSAPP_PROVIDER;
  const body = `Your WorkistoIndia verification code is ${code}. It expires in 5 minutes. Do not share this code with anyone.`;
  try {
    if (provider === "meta") {
      return await sendViaMetaCloudApi(to, code);
    }
    if (provider === "wati" && process.env.WATI_API_URL) {
      const resp = await fetch(`${process.env.WATI_API_URL}/sendSessionMessage`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.WATI_API_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ phone: to, messageText: body }),
      });
      return resp.ok;
    }
    if (provider === "twilio" && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_WHATSAPP_FROM) {
      const { default: twilio } = await import("twilio");
      const client = twilio(process.env.TWILIO_ACCOUNT_SID!, process.env.TWILIO_AUTH_TOKEN!);
      await client.messages.create({
        from: process.env.TWILIO_WHATSAPP_FROM!,
        to: `whatsapp:${to}`,
        body,
      });
      return true;
    }
  } catch (e) {
    console.error("[otp] whatsapp send failed:", (e as any)?.message ?? e);
  }
  return false;
}

async function sendViaSms(to: string, code: string): Promise<boolean> {
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_SMS_FROM) return false;
  try {
    const { default: twilio } = await import("twilio");
    const client = twilio(process.env.TWILIO_ACCOUNT_SID!, process.env.TWILIO_AUTH_TOKEN!);
    await client.messages.create({
      from: process.env.TWILIO_SMS_FROM!,
      to,
      body: `WorkistoIndia: your verification code is ${code}. Expires in 5 min.`,
    });
    return true;
  } catch (e) {
    console.error("[otp] sms send failed:", (e as any)?.message ?? e);
    return false;
  }
}

/**
 * Voice OTP — Twilio places a call and reads the code aloud using TTS.
 * Used as the "Don't have WhatsApp?" alternative. Works on every phone
 * (including feature phones) and avoids Truecaller/DND issues that real
 * flash calls suffer from. To swap to a true flash-call vendor (Sinch,
 * Bird, Telesign) later, replace just this function.
 */
async function sendViaVoiceCall(to: string, code: string): Promise<boolean> {
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_VOICE_FROM) return false;
  try {
    const { default: twilio } = await import("twilio");
    const client = twilio(process.env.TWILIO_ACCOUNT_SID!, process.env.TWILIO_AUTH_TOKEN!);
    // Pause between digits so the user can write them down; repeat once.
    const spoken = code.split("").join(", ");
    const twiml =
      `<Response>` +
      `<Pause length="1"/>` +
      `<Say voice="alice" language="en-IN">Your WorkistoIndia verification code is. ${spoken}. I repeat. ${spoken}.</Say>` +
      `<Pause length="1"/>` +
      `<Say voice="alice" language="en-IN">${spoken}. Thank you.</Say>` +
      `</Response>`;
    await client.calls.create({
      from: process.env.TWILIO_VOICE_FROM!,
      to,
      twiml,
    });
    return true;
  } catch (e) {
    console.error("[otp] voice call failed:", (e as any)?.message ?? e);
    return false;
  }
}

export type OtpChannel = "whatsapp" | "voice" | "sms";

/**
 * Generate and dispatch an OTP for `mobile` over the user-selected `channel`.
 *
 * "whatsapp" (default) → Meta Cloud API / WATI / Twilio WhatsApp depending on
 *                        WHATSAPP_PROVIDER, with SMS auto-fallback for resilience.
 * "voice"             → Twilio places a call and reads the code aloud (TTS).
 *                        No silent fallback — the user chose voice deliberately.
 *
 * Rate-limited to 3 sends per 15-minute window per number.
 */
export async function sendOtp(
  mobile: string,
  requestedChannel: "whatsapp" | "voice" = "whatsapp",
): Promise<{ sent: true; channel: OtpChannel }> {
  const admin = supabaseAdmin();
  const windowStart = new Date(Date.now() - SEND_WINDOW_MINUTES * 60 * 1000).toISOString();

  const { count } = await admin
    .from("otp_codes")
    .select("id", { count: "exact", head: true })
    .eq("mobile", mobile)
    .gte("created_at", windowStart);

  if ((count ?? 0) >= MAX_SENDS_PER_WINDOW) {
    throw new HttpError(429, "otp_rate_limited");
  }

  const code = generateCode();
  const code_hash = hashCode(mobile, code);
  const expires_at = new Date(Date.now() + CODE_TTL_SECONDS * 1000).toISOString();

  let channel: OtpChannel;
  let ok = false;

  if (requestedChannel === "voice") {
    channel = "voice";
    ok = await sendViaVoiceCall(mobile, code);
  } else {
    channel = "whatsapp";
    ok = await sendViaWhatsApp(mobile, code);
    // Resilience fallback for WhatsApp: if delivery fails (e.g. user doesn't
    // actually have WA), try SMS so the user still completes signup. Voice
    // path has no silent fallback — the user explicitly chose voice.
    if (!ok) {
      channel = "sms";
      ok = await sendViaSms(mobile, code);
    }
  }

  if (!ok) {
    if (process.env.NODE_ENV === "development") {
      console.log(`[otp] DEV fallback — code for ${mobile}: ${code}`);
    } else {
      throw new HttpError(502, "otp_delivery_failed");
    }
  }

  const { error: insErr } = await admin
    .from("otp_codes")
    .insert({ mobile, code_hash, channel, expires_at });
  if (insErr) {
    // Log the real Supabase error so we can debug missing tables, RLS issues,
    // column mismatches, etc. The client still sees a generic code.
    console.error("[otp] persist failed:", insErr.message, insErr.details, insErr.hint);
    throw new HttpError(500, "otp_persist_failed");
  }

  return { sent: true, channel };
}

/**
 * Verify a signup token issued by verifyOtp(). Throws if the token is missing,
 * tampered, expired, has the wrong purpose, or its mobile does not match the
 * mobile the caller is trying to register. /register calls this to ensure no
 * account can be created without a recent OTP verification.
 */
export function assertSignupToken(token: string | undefined, mobile: string): void {
  if (!token) throw new HttpError(401, "signup_token_required");
  let decoded: any;
  try {
    decoded = jwt.verify(token, pepper());
  } catch (e: any) {
    if (e?.name === "TokenExpiredError") throw new HttpError(401, "signup_token_expired");
    throw new HttpError(401, "signup_token_invalid");
  }
  if (decoded?.purpose !== SIGNUP_TOKEN_PURPOSE) {
    throw new HttpError(401, "signup_token_invalid");
  }
  if (decoded?.mobile !== mobile) {
    throw new HttpError(401, "signup_token_mobile_mismatch");
  }
}

/**
 * Verify `code` against the most recent unconsumed OTP for `mobile`.
 * Increments attempts on mismatch; locks after MAX_VERIFY_ATTEMPTS.
 * On success: marks the row consumed, flips users.mobile_verified for any
 * existing user with this mobile, and returns a 10-minute signup_token the
 * client must pass to /register so account creation can't bypass OTP.
 */
export async function verifyOtp(
  mobile: string,
  code: string,
): Promise<{ verified: true; signup_token: string }> {
  const admin = supabaseAdmin();

  // Dev bypass: short-circuit when running locally and the caller submits the
  // configured bypass code. Still flips mobile_verified on any existing user
  // and issues a real signup_token so /register works end-to-end.
  if (isDevBypassEnabled() && code === devBypassCode()) {
    console.warn(`[otp] DEV BYPASS used — mobile=${mobile}`);
    await admin
      .from("users")
      .update({ mobile, mobile_verified: true })
      .eq("mobile", mobile);
    const signup_token = jwt.sign(
      { mobile, purpose: SIGNUP_TOKEN_PURPOSE },
      pepper(),
      { expiresIn: SIGNUP_TOKEN_TTL },
    );
    return { verified: true, signup_token };
  }

  const { data: row, error } = await admin
    .from("otp_codes")
    .select("*")
    .eq("mobile", mobile)
    .is("consumed_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new HttpError(500, "otp_lookup_failed");
  if (!row) throw new HttpError(400, "otp_not_found");

  if (new Date(row.expires_at).getTime() < Date.now()) {
    throw new HttpError(400, "otp_expired");
  }
  if (row.attempts >= MAX_VERIFY_ATTEMPTS) {
    throw new HttpError(429, "otp_attempts_exceeded");
  }

  const expected = row.code_hash as string;
  const provided = hashCode(mobile, code);
  if (!timingSafeEqualHex(expected, provided)) {
    await admin.from("otp_codes").update({ attempts: row.attempts + 1 }).eq("id", row.id);
    throw new HttpError(400, "otp_invalid");
  }

  await admin
    .from("otp_codes")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", row.id);

  // Flip mobile_verified on any existing public.users row matching this mobile.
  // For new signups (no row yet) this is a no-op; /register will trust the
  // recently consumed OTP via the verifyOtp call from the signup endpoint.
  await admin
    .from("users")
    .update({ mobile: mobile, mobile_verified: true })
    .eq("mobile", mobile);

  const signup_token = jwt.sign(
    { mobile, purpose: SIGNUP_TOKEN_PURPOSE },
    pepper(),
    { expiresIn: SIGNUP_TOKEN_TTL },
  );

  return { verified: true, signup_token };
}

/**
 * Daily janitor — deletes OTP rows older than 24 hours. Codes live 5 minutes,
 * so 24-hour-old rows are guaranteed expired or consumed and serve no purpose.
 * Keeps the rate-limit count query fast and the table small.
 */
export async function cleanupExpiredOtps(): Promise<{ deleted: number }> {
  const admin = supabaseAdmin();
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { error, count } = await admin
    .from("otp_codes")
    .delete({ count: "exact" })
    .lt("created_at", cutoff);
  if (error) throw new Error(`otp cleanup failed: ${error.message}`);
  return { deleted: count ?? 0 };
}
