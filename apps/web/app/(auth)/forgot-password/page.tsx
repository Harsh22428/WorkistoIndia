"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

const RESEND_COOLDOWN = 30; // seconds between OTP sends — matches registration

// Map API error codes to readable copy. Mirrors the OTP errors surfaced during
// registration plus the reset-specific ones.
function friendlyError(e: any): string {
  switch (e?.message) {
    case "otp_rate_limited": return "Too many codes requested. Please wait a few minutes and try again.";
    case "otp_delivery_failed": return "We couldn't send the email right now. Please try again shortly.";
    case "otp_not_found": return "Request a code first, then enter it below.";
    case "otp_invalid": return "That code is incorrect. Please check and try again.";
    case "otp_expired": return "That code has expired. Request a new one.";
    case "otp_attempts_exceeded": return "Too many incorrect attempts. Request a new code.";
    case "reset_failed": return "We couldn't reset this account. Check the email address and try again.";
    default: return e?.message ?? "Something went wrong. Please try again.";
  }
}

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  // Tick the resend cooldown down to zero.
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  async function sendCode() {
    setErr(""); setLoading(true);
    try {
      await api("/api/auth/send-email-otp", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), purpose: "reset" }),
      });
      setStep("reset");
      setOtp("");
      setNotice(`We sent a 6-digit code to ${email.trim()}. It expires in 10 minutes.`);
      setResendIn(RESEND_COOLDOWN);
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    await sendCode();
  }

  async function resend() {
    if (resendIn > 0 || loading) return;
    await sendCode();
  }

  async function resetPassword(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (password.length < 6) { setErr("Password must be at least 6 characters."); return; }
    if (password !== confirm) { setErr("Passwords do not match."); return; }
    setLoading(true);
    try {
      await api("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), otp, password }),
      });
      router.push("/login?reset=1");
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display">Reset your password</h1>
        <p className="mt-1 text-sm text-ink-500">
          {step === "email"
            ? "Enter your account email and we'll send you a code."
            : "Enter the code we emailed you and choose a new password."}
        </p>
      </div>

      <div className="card">
        {step === "email" ? (
          <form onSubmit={requestCode} className="space-y-4">
            <div className="field">
              <label className="label">Email</label>
              <div className="relative">
                <Icon.Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input
                  type="email"
                  autoComplete="email"
                  className="input pl-10"
                  placeholder="you@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <p className="help">Use the email you registered with. Reset by email is not available for phone-only sign-ins.</p>
            </div>
            <Button type="submit" className="w-full" loading={loading}>Send code</Button>
          </form>
        ) : (
          <form onSubmit={resetPassword} className="space-y-4">
            <div className="field">
              <label className="label">Verification code</label>
              <input
                className="input tracking-[0.4em] text-center"
                maxLength={6}
                inputMode="numeric"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="● ● ● ● ● ●"
                required
              />
              <button
                type="button"
                onClick={resend}
                disabled={resendIn > 0 || loading}
                className="mt-2 text-xs font-semibold text-brand-700 hover:underline disabled:text-ink-400 disabled:no-underline"
              >
                {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
              </button>
            </div>
            <div className="field">
              <label className="label">New password</label>
              <div className="relative">
                <input
                  autoComplete="new-password"
                  className="input pr-10"
                  type={showPwd ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  required
                />
                <button type="button" onClick={() => setShowPwd((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-400 hover:text-ink-700" aria-label="Toggle password">
                  <Icon.Eye size={16} />
                </button>
              </div>
            </div>
            <div className="field">
              <label className="label">Confirm new password</label>
              <input
                autoComplete="new-password"
                className="input"
                type={showPwd ? "text" : "password"}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" loading={loading}>Reset password</Button>
          </form>
        )}

        {notice && !err && <div className="mt-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-700">{notice}</div>}
        {err && <div className="mt-4 rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}
      </div>

      <p className="text-center text-sm text-ink-500">
        Remembered it? <Link className="link font-semibold" href="/login">Back to sign in</Link>
      </p>
    </div>
  );
}
