"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { isValidIndianMobile } from "@workisto/shared";
import { Button } from "@/components/ui/Button";
import { MobileInput } from "@/components/ui/MobileInput";

const RESEND_COOLDOWN = 30;

// Map API error codes (services/otp.ts) to messages a user can act on.
const ERROR_MESSAGES: Record<string, string> = {
  otp_rate_limited: "Too many code requests. Please wait a few minutes before trying again.",
  otp_delivery_failed: "We couldn't deliver the code. Check the number and try again.",
  otp_not_found: "No code found. Please request a new one.",
  otp_expired: "That code has expired. Request a new one.",
  otp_invalid: "Incorrect code. Please try again.",
  otp_attempts_exceeded: "Too many incorrect attempts. Request a new code.",
  mobile_already_registered: "This mobile number is already linked to another account.",
  signup_token_expired: "Verification expired. Please verify again.",
  signup_token_invalid: "Verification failed. Please verify again.",
};
function friendlyError(e: any): string {
  const code = e?.message ?? "";
  return ERROR_MESSAGES[code] ?? (code || "Something went wrong");
}

// Post-signup mobile verification gate (primarily Google OAuth sign-ins,
// whose accounts are created without a mobile). Same WhatsApp-first OTP
// service as /register: /send-otp → /verify-otp → attach the verified
// number to the logged-in user, then continue to their dashboard.
export default function VerifyPhonePage() {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/candidate";
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [channel, setChannel] = useState<"whatsapp" | "sms">("whatsapp");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  async function sendOtp() {
    if (!isValidIndianMobile(mobile)) { setErr("Enter a valid 10-digit Indian mobile number."); return; }
    setErr(""); setLoading(true);
    try {
      const res = await api<{ sent: true; channel: "whatsapp" | "sms" }>(
        "/api/auth/send-otp",
        { method: "POST", body: JSON.stringify({ mobile, channel: "whatsapp" }) },
      );
      setChannel(res.channel === "sms" ? "sms" : "whatsapp");
      setOtp("");
      setOtpSent(true);
      setResendIn(RESEND_COOLDOWN);
      // Countdown for the resend button.
      const t = setInterval(() => setResendIn((s) => { if (s <= 1) { clearInterval(t); return 0; } return s - 1; }), 1000);
    } catch (e: any) {
      setErr(friendlyError(e));
    } finally { setLoading(false); }
  }

  async function verifyOtp() {
    setErr(""); setLoading(true);
    try {
      const { signup_token } = await api<{ verified: true; signup_token: string }>(
        "/api/auth/verify-otp",
        { method: "POST", body: JSON.stringify({ mobile, otp }) },
      );
      await api("/api/auth/attach-mobile", { method: "POST", body: JSON.stringify({ mobile, signup_token }) });
      router.replace(next);
    } catch (e: any) {
      setErr(friendlyError(e));
    } finally { setLoading(false); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display">Verify your mobile</h1>
        <p className="mt-1 text-sm text-ink-500">
          One last step before your dashboard — we verify every account's mobile number over WhatsApp.
        </p>
      </div>

      <div className="card space-y-4">
        <MobileInput
          value={mobile}
          onChange={(m) => { if (!otpSent) setMobile(m); }}
          hint="We'll send a 6-digit code to this number on WhatsApp."
        />

        {otpSent && (
          <div className="field">
            <label className="label">WhatsApp verification code</label>
            <input
              className="input text-center text-lg tracking-[0.5em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="------"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              autoFocus
            />
            <p className="help">
              We sent the code via {channel === "sms" ? "SMS" : "WhatsApp"} to <span className="font-semibold text-ink-700">+91 {mobile}</span>.
              {" "}Didn't get it?{" "}
              {resendIn > 0 ? (
                <span className="text-ink-400">Resend in {resendIn}s</span>
              ) : (
                <button type="button" onClick={sendOtp} className="link font-semibold" disabled={loading}>Resend code</button>
              )}
            </p>
          </div>
        )}

        {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

        {!otpSent ? (
          <Button onClick={sendOtp} loading={loading} className="w-full" disabled={mobile.length !== 10}>
            Get WhatsApp verification code
          </Button>
        ) : (
          <div className="space-y-2">
            <Button onClick={verifyOtp} loading={loading} className="w-full" disabled={otp.length !== 6}>
              Verify &amp; continue
            </Button>
            <button
              type="button"
              onClick={() => { setOtp(""); setOtpSent(false); setErr(""); }}
              className="w-full text-xs text-ink-500 hover:text-ink-700"
            >
              ← Change number
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
