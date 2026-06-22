"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { passwordLogin } from "@/lib/auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";

export default function ArcLogin() {
  const router = useRouter();
  const [mode, setMode] = useState<"email" | "otp">("email");
  // `identifier` accepts either an email or a mobile number — resolved server-side.
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function loginEmail(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setLoading(true);
    try {
      await passwordLogin(identifier, password);
      router.push("/callback?next=/partner");
    } catch (e: any) {
      setErr(e?.message === "invalid_credentials"
        ? "Incorrect email/phone or password."
        : (e?.message ?? "Sign in failed"));
    } finally {
      setLoading(false);
    }
  }

  async function sendOtp() {
    setErr(""); setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({ phone: mobile });
    setLoading(false);
    if (error) setErr(error.message); else setOtpSent(true);
  }

  async function verifyOtp() {
    setErr(""); setLoading(true);
    const { error } = await supabase.auth.verifyOtp({ phone: mobile, token: otp, type: "sms" });
    setLoading(false);
    if (error) setErr(error.message);
    else router.push("/callback?next=/partner");
  }

  return (
    <div className="space-y-6">
      <div>
        <Badge tone="success" className="mb-3">ARC (Authorized Registration Center)</Badge>
        <h1 className="font-display">Sign in to your ARC dashboard</h1>
        <p className="mt-1 text-sm text-ink-500">
          New ARC partner?{" "}
          <Link className="link font-semibold" href="/arc/register">Create your account</Link>
        </p>
      </div>

      <div className="card">
        <div className="grid grid-cols-2 rounded-xl bg-ink-100 p-1">
          <button
            onClick={() => setMode("email")}
            className={`rounded-lg py-2 text-sm font-semibold transition ${mode === "email" ? "bg-white text-ink-900 shadow-sm" : "text-ink-500"}`}
          >
            Password
          </button>
          <button
            onClick={() => setMode("otp")}
            className={`rounded-lg py-2 text-sm font-semibold transition ${mode === "otp" ? "bg-white text-ink-900 shadow-sm" : "text-ink-500"}`}
          >
            Mobile OTP
          </button>
        </div>

        {mode === "email" ? (
          <form onSubmit={loginEmail} className="mt-5 space-y-4">
            <div className="field">
              <label className="label">Email or phone number</label>
              <div className="relative">
                <Icon.Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input
                  autoComplete="username"
                  className="input pl-10"
                  placeholder="you@email.com or +91 9xxxxxxxxx"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  required
                />
              </div>
            </div>
            <div className="field">
              <div className="flex items-center justify-between">
                <label className="label">Password</label>
                <Link href="/forgot-password" className="text-xs font-semibold text-brand-700 hover:underline">Forgot?</Link>
              </div>
              <div className="relative">
                <input
                  autoComplete="current-password"
                  className="input pr-10"
                  type={showPwd ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-400 hover:text-ink-700"
                  aria-label="Toggle password"
                >
                  <Icon.Eye size={16} />
                </button>
              </div>
            </div>
            <Button type="submit" className="w-full !bg-success-600 hover:!bg-success-700" loading={loading}>
              Sign in
            </Button>
          </form>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="field">
              <label className="label">Mobile</label>
              <div className="relative">
                <Icon.Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input
                  className="input pl-10"
                  placeholder="+91 9xxxx xxxxx"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                />
              </div>
            </div>
            {otpSent && (
              <div className="field">
                <label className="label">OTP</label>
                <input
                  className="input tracking-[0.4em] text-center"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="● ● ● ● ● ●"
                />
                <p className="help">Enter the 6-digit code sent to your mobile.</p>
              </div>
            )}
            <Button
              onClick={otpSent ? verifyOtp : sendOtp}
              loading={loading}
              className="w-full !bg-success-600 hover:!bg-success-700"
            >
              {otpSent ? "Verify & sign in" : "Send OTP"}
            </Button>
          </div>
        )}

        {err && <div className="mt-4 rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}
      </div>

      <p className="text-center text-xs text-ink-500">
        By continuing you agree to the{" "}
        <Link href="/terms" className="link">Terms</Link> and{" "}
        <Link href="/privacy" className="link">Privacy Policy</Link>.
      </p>
    </div>
  );
}
