"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { passwordLogin } from "@/lib/auth";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

export default function LoginPage() {
  const router = useRouter();
  const t = useTranslations("auth");
  // Don't default to a dashboard here — the role isn't known yet. When there's
  // no explicit `next` (e.g. a plain sign-in, not a bounce from a protected
  // page), /callback resolves the destination from the user's role. Hardcoding
  // "/candidate" was sending employers/partners to the candidate dashboard.
  const params = useSearchParams();
  const next = params.get("next");
  // Set by the forgot-password flow after a successful reset.
  const justReset = params.get("reset") === "1";
  const callbackUrl = next ? `/callback?next=${encodeURIComponent(next)}` : "/callback";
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
      router.push(callbackUrl);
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
    if (error) setErr(error.message); else router.push(callbackUrl);
  }
  async function google() {
    const redirectTo = `${window.location.origin}${callbackUrl}`;
    await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display">{t("loginTitle")}</h1>
        <p className="mt-1 text-sm text-ink-500">{t("noAccount")} <Link className="link font-semibold" href="/register">{t("registerTitle")}</Link></p>
      </div>

      {justReset && (
        <div className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700">
          Your password has been reset. Please sign in with your new password.
        </div>
      )}

      <div className="card">
        <div className="grid grid-cols-2 rounded-xl bg-ink-100 p-1">
          <button onClick={() => setMode("email")} className={`rounded-lg py-2 text-sm font-semibold transition ${mode === "email" ? "bg-white text-ink-900 shadow-sm" : "text-ink-500"}`}>{t("password")}</button>
          <button onClick={() => setMode("otp")} className={`rounded-lg py-2 text-sm font-semibold transition ${mode === "otp" ? "bg-white text-ink-900 shadow-sm" : "text-ink-500"}`}>{t("otp")}</button>
        </div>

        {mode === "email" ? (
          <form onSubmit={loginEmail} className="mt-5 space-y-4">
            <div className="field">
              <label className="label">Email or phone number</label>
              <div className="relative">
                <Icon.Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input autoComplete="username" className="input pl-10" placeholder="you@email.com or +91 9xxxxxxxxx" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
              </div>
            </div>
            <div className="field">
              <div className="flex items-center justify-between">
                <label className="label">{t("password")}</label>
                <Link href="/forgot-password" className="text-xs font-semibold text-brand-700 hover:underline">Forgot?</Link>
              </div>
              <div className="relative">
                <input autoComplete="current-password" className="input pr-10" type={showPwd ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required />
                <button type="button" onClick={() => setShowPwd((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-400 hover:text-ink-700" aria-label="Toggle password">
                  <Icon.Eye size={16} />
                </button>
              </div>
            </div>
            <Button type="submit" className="w-full" loading={loading}>{t("loginTitle")}</Button>
          </form>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="field">
              <label className="label">{t("mobile")}</label>
              <div className="relative">
                <Icon.Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input className="input pl-10" placeholder="+91 9xxxx xxxxx" value={mobile} onChange={(e) => setMobile(e.target.value)} />
              </div>
            </div>
            {otpSent && (
              <div className="field">
                <label className="label">{t("otp")}</label>
                <input className="input tracking-[0.4em] text-center" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="● ● ● ● ● ●" />
                <p className="help">Enter the 6-digit code sent to your mobile.</p>
              </div>
            )}
            <Button onClick={otpSent ? verifyOtp : sendOtp} loading={loading} className="w-full">
              {otpSent ? t("verifyOtp") : t("sendOtp")}
            </Button>
          </div>
        )}

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-ink-100" />
          <span className="text-xs text-ink-400">or</span>
          <div className="h-px flex-1 bg-ink-100" />
        </div>

        <Button onClick={google} variant="outline" className="w-full" leftIcon={
          <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden>
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.2 29.3 35 24 35c-6.1 0-11-4.9-11-11s4.9-11 11-11c2.7 0 5.2 1 7.1 2.7l5.7-5.7C32.7 6.7 28.6 5 24 5 13.5 5 5 13.5 5 24s8.5 19 19 19 19-8.5 19-19c0-1.2-.1-2.3-.4-3.5z"/>
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 16 19 13 24 13c2.7 0 5.2 1 7.1 2.7l5.7-5.7C32.7 6.7 28.6 5 24 5 16.4 5 9.9 9.3 6.3 14.7z"/>
            <path fill="#4CAF50" d="M24 43c4.5 0 8.6-1.7 11.7-4.5l-5.4-4.6C28.5 35.3 26.4 36 24 36c-5.3 0-9.7-3.4-11.3-8l-6.5 5C9.5 38.6 16.2 43 24 43z"/>
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.4 5.7l5.4 4.6C40.7 36 44 30.5 44 24c0-1.2-.1-2.3-.4-3.5z"/>
          </svg>
        }>
          {t("continueGoogle")}
        </Button>

        {err && <div className="mt-4 rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}
      </div>

      <p className="text-center text-xs text-ink-500">By continuing you agree to the <Link href="/terms" className="link">Terms</Link> and <Link href="/privacy" className="link">Privacy Policy</Link>.</p>
    </div>
  );
}
