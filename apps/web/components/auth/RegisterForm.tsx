"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { passwordLogin } from "@/lib/auth";
import { BrandName } from "@/components/ui/BrandName";
import { dashboardForRole } from "@/lib/roleRoutes";
import { isValidIndianMobile } from "@workisto/shared";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { MobileInput } from "@/components/ui/MobileInput";

const ROLE_OPTIONS = [
  { value: "candidate", label: "Search for a job", desc: "Find jobs across India", icon: <Icon.Search /> },
  { value: "employer", label: "Search for candidates", desc: "Hire 3× faster with AI", icon: <Icon.Users /> },
];

// Primary verification channel. When true (default once WhatsApp Business is
// live) signup verifies over WhatsApp first and only falls back to email OTP if
// WhatsApp delivery fails or the user has no WhatsApp. Set
// NEXT_PUBLIC_WHATSAPP_OTP_PRIMARY=false to revert to email-only verification
// (instant rollback if the WhatsApp provider has issues at launch).
const WHATSAPP_OTP_PRIMARY = process.env.NEXT_PUBLIC_WHATSAPP_OTP_PRIMARY !== "false";

// Map the API's raw error codes (see apps/api middleware/error.ts + services/otp.ts
// + services/emailOtp.ts) to messages a user can act on.
const ERROR_MESSAGES: Record<string, string> = {
  validation_error: "Please check your details and try again.",
  otp_rate_limited: "Too many code requests. Please wait a few minutes before trying again.",
  otp_delivery_failed: "We couldn't deliver the code. Check the address/number and try again.",
  otp_not_found: "No code found. Please request a new one.",
  otp_expired: "That code has expired. Request a new one.",
  otp_invalid: "Incorrect code. Please try again.",
  otp_attempts_exceeded: "Too many incorrect attempts. Request a new code.",
  verification_required: "Please verify your WhatsApp or email to continue.",
  email_already_registered: "This email is already registered. Please sign in instead.",
  mobile_already_registered: "This mobile number is already registered. Please sign in instead.",
  email_token_required: "Email verification expired. Please verify your email again.",
  email_token_expired: "Email verification expired. Please verify your email again.",
  email_token_invalid: "Email verification failed. Please verify your email again.",
  email_token_mismatch: "Email changed. Please verify the new address.",
  signup_token_required: "Phone verification expired. Please verify your WhatsApp again.",
  signup_token_expired: "Phone verification expired. Please verify your WhatsApp again.",
  signup_token_invalid: "Phone verification failed. Please verify your WhatsApp again.",
  signup_token_mobile_mismatch: "Phone number changed. Please verify the new number.",
};
function friendlyError(e: any): string {
  const code = e?.message ?? "";
  return ERROR_MESSAGES[code] ?? (code || "Something went wrong");
}

const RESEND_COOLDOWN = 30; // seconds

// "whatsapp_otp" → primary channel (WhatsApp code). "email_otp" → fallback.
type Step = "details" | "whatsapp_otp" | "email_otp";

export function RegisterForm({
  initialRole = "candidate",
  onClose,
}: {
  // Preselected role. registration_partner is handled by the caller (ARC has its
  // own portal), so only candidate/employer reach here.
  initialRole?: string;
  // Provided when rendered inside a modal — lets us close it (e.g. on the
  // Google OAuth redirect, which navigates away anyway).
  onClose?: () => void;
}) {
  const router = useRouter();

  const [form, setForm] = useState({
    name: "", email: "", mobile: "", password: "",
    role: initialRole === "registration_partner" ? "candidate" : initialRole,
  });
  const [showPwd, setShowPwd] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  // Must accept Terms & Privacy before registering (single checkbox).
  const [agreed, setAgreed] = useState(false);

  // Multi-step: details → WhatsApp OTP (primary) → register.
  // If WhatsApp delivery fails (or the user taps the email link) we switch to
  // the email_otp step instead.
  const [step, setStep] = useState<Step>("details");
  // WhatsApp (mobile) OTP state.
  const [otp, setOtp] = useState("");
  const [channel, setChannel] = useState<"whatsapp" | "sms" | null>(null);
  // Email OTP (fallback) state.
  const [emailOtp, setEmailOtp] = useState("");
  // True when we landed on the email step because WhatsApp delivery failed
  // (vs. the user choosing it) — drives the explanatory banner.
  const [emailWasAutoFallback, setEmailWasAutoFallback] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  // ── Step 1: submit details → start verification ───────────────────
  async function submitDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!agreed) { setErr("Please accept the Terms & Privacy Policy to continue."); return; }
    if (!isValidIndianMobile(form.mobile)) {
      setErr("Enter a valid 10-digit Indian mobile number (e.g. 9876543210).");
      return;
    }
    setErr(""); setLoading(true);
    try {
      if (WHATSAPP_OTP_PRIMARY) {
        await startWhatsApp();
      } else {
        await startEmailFallback(false);
      }
    } catch (e: any) {
      // WhatsApp delivery failed at the send step → fall back to email so the
      // user can still finish signing up. Any other error surfaces as-is.
      if (WHATSAPP_OTP_PRIMARY) {
        try { await startEmailFallback(true); }
        catch (e2: any) { setErr(friendlyError(e2)); }
      } else {
        setErr(friendlyError(e));
      }
    } finally { setLoading(false); }
  }

  // ── WhatsApp (primary) ────────────────────────────────────────────
  async function startWhatsApp() {
    const res = await api<{ sent: true; channel: "whatsapp" | "voice" | "sms" }>(
      "/api/auth/send-otp",
      { method: "POST", body: JSON.stringify({ mobile: form.mobile, channel: "whatsapp" }) },
    );
    setChannel(res.channel === "sms" ? "sms" : "whatsapp");
    setOtp("");
    setStep("whatsapp_otp");
    setResendIn(RESEND_COOLDOWN);
  }

  async function resendWhatsApp() {
    if (resendIn > 0 || loading) return;
    setErr(""); setLoading(true);
    try {
      const res = await api<{ sent: true; channel: "whatsapp" | "voice" | "sms" }>(
        "/api/auth/send-otp",
        { method: "POST", body: JSON.stringify({ mobile: form.mobile, channel: "whatsapp" }) },
      );
      setChannel(res.channel === "sms" ? "sms" : "whatsapp");
      setResendIn(RESEND_COOLDOWN);
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  async function verifyWhatsAppAndRegister(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setLoading(true);
    try {
      const { signup_token } = await api<{ verified: true; signup_token: string }>(
        "/api/auth/verify-otp",
        { method: "POST", body: JSON.stringify({ mobile: form.mobile, otp }) },
      );
      await doRegister({ signup_token });
    } catch (e: any) { setErr(friendlyError(e)); setLoading(false); }
  }

  // ── Email (fallback) ──────────────────────────────────────────────
  // auto = true when WhatsApp delivery failed; false when the user chose email.
  async function startEmailFallback(auto: boolean) {
    await api("/api/auth/send-email-otp", {
      method: "POST",
      body: JSON.stringify({ email: form.email }),
    });
    setEmailWasAutoFallback(auto);
    setEmailOtp("");
    setStep("email_otp");
    setResendIn(RESEND_COOLDOWN);
  }

  // Manual fallback from the WhatsApp screen ("Not on WhatsApp?"). Wrapped so it
  // can surface its own errors and toggle loading.
  async function switchToEmail() {
    if (loading) return;
    setErr(""); setLoading(true);
    try { await startEmailFallback(false); }
    catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  async function resendEmail() {
    if (resendIn > 0 || loading) return;
    setErr(""); setLoading(true);
    try {
      await api("/api/auth/send-email-otp", {
        method: "POST",
        body: JSON.stringify({ email: form.email }),
      });
      setResendIn(RESEND_COOLDOWN);
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  async function verifyEmailAndRegister(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setLoading(true);
    try {
      const { email_token } = await api<{ verified: true; email_token: string }>(
        "/api/auth/verify-email-otp",
        { method: "POST", body: JSON.stringify({ email: form.email, otp: emailOtp }) },
      );
      await doRegister({ email_token });
    } catch (e: any) { setErr(friendlyError(e)); setLoading(false); }
  }

  async function doRegister(tokens: { signup_token?: string; email_token?: string }) {
    const dest = dashboardForRole(form.role);
    await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ ...form, ...tokens }),
    });
    // Land the user straight on their dashboard: sign them in with the password
    // they just set (register doesn't return a session), then route by role. If
    // auto sign-in fails for any reason, fall back to the login page pre-seeded
    // with the destination so they can finish manually.
    try {
      await passwordLogin(form.email, form.password);
      onClose?.();
      router.push(dest);
    } catch {
      router.push(`/login?next=${dest}`);
    }
  }

  async function google() {
    // Persist intended role so /sync picks it up after the OAuth round-trip.
    if (typeof window !== "undefined") sessionStorage.setItem("pending_role", form.role);
    const next = dashboardForRole(form.role);
    const redirectTo = `${window.location.origin}/callback?next=${encodeURIComponent(next)}`;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, queryParams: { prompt: "select_account" } },
    });
  }

  const heading =
    step === "details" ? "Create your account"
    : step === "whatsapp_otp" ? "Verify your WhatsApp"
    : "Verify your email";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display">{heading}</h1>
        {step === "details" ? (
          <p className="mt-1 text-sm text-ink-500">Already have one? <Link className="link font-semibold" href="/login">Sign in</Link></p>
        ) : step === "whatsapp_otp" ? (
          <p className="mt-1 text-sm text-ink-500">
            We sent a 6-digit code via {channel === "sms" ? "SMS" : "WhatsApp"} to <span className="font-semibold text-ink-700">{form.mobile}</span>.
          </p>
        ) : (
          <p className="mt-1 text-sm text-ink-500">
            We sent a 6-digit code to <span className="font-semibold text-ink-700">{form.email}</span>. Check your inbox (and spam).
          </p>
        )}
      </div>

      {/* ── STEP: WHATSAPP OTP (primary) ── */}
      {step === "whatsapp_otp" ? (
        <div className="card space-y-5">
          <form onSubmit={verifyWhatsAppAndRegister} className="space-y-4">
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
                required
              />
              <p className="help">
                Didn't get it?{" "}
                {resendIn > 0 ? (
                  <span className="text-ink-400">Resend in {resendIn}s</span>
                ) : (
                  <button type="button" onClick={resendWhatsApp} className="link font-semibold" disabled={loading}>
                    Resend code
                  </button>
                )}
                {" · "}
                <button type="button" onClick={switchToEmail} className="link font-semibold" disabled={loading}>
                  Not on WhatsApp? Get the code by email
                </button>
              </p>
            </div>

            {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

            <Button type="submit" className="w-full" loading={loading} disabled={otp.length !== 6}>
              Verify &amp; create account
            </Button>
            <button
              type="button"
              onClick={() => { setStep("details"); setErr(""); }}
              className="w-full text-center text-sm text-ink-500 hover:text-ink-700"
            >
              ← Edit my details
            </button>
          </form>
        </div>

      /* ── STEP: EMAIL OTP (fallback) ── */
      ) : step === "email_otp" ? (
        <div className="card space-y-5">
          {emailWasAutoFallback && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
              We couldn't reach you on WhatsApp, so we emailed your code instead.
            </div>
          )}
          <form onSubmit={verifyEmailAndRegister} className="space-y-4">
            <div className="field">
              <label className="label">Email verification code</label>
              <input
                className="input text-center text-lg tracking-[0.5em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="------"
                value={emailOtp}
                onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                autoFocus
                required
              />
              <p className="help">
                Didn't get it?{" "}
                {resendIn > 0 ? (
                  <span className="text-ink-400">Resend in {resendIn}s</span>
                ) : (
                  <button type="button" onClick={resendEmail} className="link font-semibold" disabled={loading}>
                    Resend code
                  </button>
                )}
              </p>
            </div>

            {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

            <Button type="submit" className="w-full" loading={loading} disabled={emailOtp.length !== 6}>
              Verify &amp; create account
            </Button>
            <button
              type="button"
              onClick={() => { setStep("details"); setErr(""); }}
              className="w-full text-center text-sm text-ink-500 hover:text-ink-700"
            >
              ← Edit my details
            </button>
          </form>
        </div>

      /* ── STEP: DETAILS ── */
      ) : (
      <div className="card space-y-5">
        <div>
          <div className="grid grid-cols-1 gap-2.5">
            {ROLE_OPTIONS.map((r) => {
              const active = form.role === r.value;
              return (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setForm({ ...form, role: r.value })}
                  className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${active ? "border-brand bg-brand-50" : "border-ink-100 bg-white hover:border-ink-200"}`}
                >
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? "bg-brand text-white" : "bg-ink-100 text-ink-600"}`}>{r.icon}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold text-ink-900">{r.label}</span>
                    <span className="block text-xs text-ink-500">{r.desc}</span>
                  </span>
                  {active && <Icon.Check size={16} className="shrink-0 text-brand" />}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={submitDetails} className="space-y-4">
          <div className="field">
            <label className="label">Full name</label>
            <input className="input" placeholder="Your full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="field">
              <label className="label">Email</label>
              <div className="relative">
                <Icon.Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input className="input pl-10" type="email" placeholder="you@email.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
            </div>
            <MobileInput
              value={form.mobile}
              onChange={(m) => setForm({ ...form, mobile: m })}
              required
            />
          </div>
          <div className="field">
            <label className="label">Password</label>
            <div className="relative">
              <input className="input pr-10" type={showPwd ? "text" : "password"} placeholder="At least 6 characters" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={6} />
              <button type="button" onClick={() => setShowPwd((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-400 hover:text-ink-700" aria-label="Toggle password">
                <Icon.Eye size={16} />
              </button>
            </div>
            <p className="help">We'll never share your details.</p>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-ink-600">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            <span>
              I agree to the <Link href="/terms" className="link font-semibold">Terms &amp; Privacy Policy</Link>.
            </span>
          </label>

          {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

          <p className="rounded-xl bg-success-50 p-3 text-center text-xs text-ink-600">
            🛡️ <BrandName /> never guarantees jobs and never asks candidates to pay for jobs.{" "}
            <Link href="/safety" className="link font-semibold">Learn more</Link>
          </p>

          <Button type="submit" className="w-full" loading={loading} disabled={!agreed} rightIcon={<Icon.ArrowRight size={16} />}>
            {WHATSAPP_OTP_PRIMARY ? "Get WhatsApp verification code" : "Get email verification code"}
          </Button>
          <p className="text-center text-xs text-ink-500">
            {WHATSAPP_OTP_PRIMARY
              ? "We'll send a 6-digit code to your WhatsApp to confirm it's you."
              : "We'll send a 6-digit code to your email to confirm it's you."}
          </p>
        </form>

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
          Continue with Google
        </Button>
      </div>
      )}

    </div>
  );
}
