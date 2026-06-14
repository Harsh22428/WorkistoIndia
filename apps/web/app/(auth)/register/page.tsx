"use client";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

const ROLE_OPTIONS = [
  { value: "candidate", label: "Search for a job", desc: "Find jobs across India", icon: <Icon.Search /> },
  { value: "employer", label: "Search for candidates", desc: "Hire 3× faster with AI", icon: <Icon.Users /> },
];

function nextPathForRole(role: string) {
  if (role === "employer") return "/employer";
  if (role === "candidate") return "/candidate";
  if (role === "registration_partner" || role === "bd_partner") return "/partner";
  return `/${role}`;
}

// Map the API's raw error codes (see apps/api middleware/error.ts + services/otp.ts)
// to messages a user can act on. Unknown codes fall through to the raw text.
const ERROR_MESSAGES: Record<string, string> = {
  validation_error: "Please check your details and try again.",
  otp_rate_limited: "Too many code requests. Please wait a few minutes before trying again.",
  otp_delivery_failed: "We couldn't deliver the code. Check the number, or try the other channel.",
  otp_not_found: "No code found for this number. Please request a new one.",
  otp_expired: "That code has expired. Request a new one.",
  otp_invalid: "Incorrect code. Please try again.",
  otp_attempts_exceeded: "Too many incorrect attempts. Request a new code.",
  signup_token_required: "Phone verification expired. Please verify your phone again.",
  signup_token_expired: "Phone verification expired. Please verify your phone again.",
  signup_token_invalid: "Phone verification failed. Please verify your phone again.",
  signup_token_mobile_mismatch: "Phone number changed. Please verify the new number.",
};
function friendlyError(e: any): string {
  const code = e?.message ?? "";
  return ERROR_MESSAGES[code] ?? (code || "Something went wrong");
}

const RESEND_COOLDOWN = 30; // seconds

export default function Register() {
  const params = useSearchParams();
  const router = useRouter();
  const rawRole = params.get("role");

  const [form, setForm] = useState({
    name: "", email: "", mobile: "", password: "",
    role: rawRole === "registration_partner" ? "candidate" : (rawRole ?? "candidate"),
  });
  const [showPwd, setShowPwd] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  // Must accept Terms & Privacy before registering (single checkbox).
  const [agreed, setAgreed] = useState(false);

  // OTP step state. "details" collects the form; "otp" verifies the mobile and
  // then registers with the returned signup_token (required by /api/auth/register).
  const [step, setStep] = useState<"details" | "otp">("details");
  const [otp, setOtp] = useState("");
  const [channel, setChannel] = useState<"whatsapp" | "voice" | "sms" | null>(null);
  // User's preferred channel before sending. Defaults to whatsapp; flipped to
  // "voice" when the user clicks "Don't have WhatsApp? Verify by call" link.
  const [preferredChannel, setPreferredChannel] = useState<"whatsapp" | "voice">("whatsapp");
  const [resendIn, setResendIn] = useState(0);

  // ARC partners have their own portal.
  useEffect(() => {
    if (rawRole === "registration_partner") router.replace("/arc/register");
  }, [rawRole, router]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  // Step 1 → 2: send the OTP, then reveal the code entry screen.
  async function sendOtp(e: React.FormEvent, channelOverride?: "whatsapp" | "voice") {
    e.preventDefault();
    if (!agreed) { setErr("Please accept the Terms & Privacy Policy to continue."); return; }
    setErr(""); setLoading(true);
    const useChannel = channelOverride ?? preferredChannel;
    try {
      const res = await api<{ sent: true; channel: "whatsapp" | "voice" | "sms" }>(
        "/api/auth/send-otp",
        { method: "POST", body: JSON.stringify({ mobile: form.mobile, channel: useChannel }) },
      );
      setChannel(res.channel);
      setPreferredChannel(useChannel);
      setStep("otp");
      setOtp("");
      setResendIn(RESEND_COOLDOWN);
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  async function resendOtp(channelOverride?: "whatsapp" | "voice") {
    if (resendIn > 0 || loading) return;
    setErr(""); setLoading(true);
    const useChannel = channelOverride ?? preferredChannel;
    try {
      const res = await api<{ sent: true; channel: "whatsapp" | "voice" | "sms" }>(
        "/api/auth/send-otp",
        { method: "POST", body: JSON.stringify({ mobile: form.mobile, channel: useChannel }) },
      );
      setChannel(res.channel);
      setPreferredChannel(useChannel);
      setResendIn(RESEND_COOLDOWN);
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  // Step 2: verify the OTP for a signup_token, then create the account.
  async function verifyAndRegister(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setLoading(true);
    try {
      const { signup_token } = await api<{ verified: true; signup_token: string }>(
        "/api/auth/verify-otp",
        { method: "POST", body: JSON.stringify({ mobile: form.mobile, otp }) },
      );
      await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ ...form, signup_token }),
      });
      router.push(`/login?next=${nextPathForRole(form.role)}`);
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  async function google() {
    // Persist intended role so /sync picks it up after the OAuth round-trip.
    if (typeof window !== "undefined") sessionStorage.setItem("pending_role", form.role);
    const next = nextPathForRole(form.role);
    const redirectTo = `${window.location.origin}/callback?next=${encodeURIComponent(next)}`;
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, queryParams: { prompt: "select_account" } },
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display">{step === "details" ? "Create your account" : "Verify your phone"}</h1>
        {step === "details" ? (
          <p className="mt-1 text-sm text-ink-500">Already have one? <Link className="link font-semibold" href="/login">Sign in</Link></p>
        ) : (
          <p className="mt-1 text-sm text-ink-500">
            {channel === "voice"
              ? <>You'll receive a <span className="font-semibold">phone call</span> on <span className="font-semibold text-ink-700">{form.mobile}</span> — listen for the 6-digit code.</>
              : <>We sent a 6-digit code via {channel === "whatsapp" ? "WhatsApp" : "SMS"} to <span className="font-semibold text-ink-700">{form.mobile}</span>.</>}
          </p>
        )}
      </div>

      {step === "otp" ? (
        <div className="card space-y-5">
          <form onSubmit={verifyAndRegister} className="space-y-4">
            <div className="field">
              <label className="label">Verification code</label>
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
                  <button type="button" onClick={() => resendOtp()} className="link font-semibold" disabled={loading}>
                    Resend code
                  </button>
                )}
                {preferredChannel === "whatsapp" && resendIn <= 0 && (
                  <>
                    {" · "}
                    <button
                      type="button"
                      onClick={() => resendOtp("voice")}
                      className="link font-semibold"
                      disabled={loading}
                    >
                      Try a phone call instead
                    </button>
                  </>
                )}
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
      ) : (
      <div className="card space-y-5">
        <div>
          <div className="grid grid-cols-2 gap-2">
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

        <form onSubmit={sendOtp} className="space-y-4">
          <div className="field">
            <label className="label">Full name</label>
            <input className="input" placeholder="Your full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field">
              <label className="label">Email</label>
              <div className="relative">
                <Icon.Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input className="input pl-10" type="email" placeholder="you@email.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
            </div>
            <div className="field">
              <label className="label">Mobile</label>
              <div className="relative">
                <Icon.Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input className="input pl-10" placeholder="+91 9xxxx xxxxx" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} required />
              </div>
            </div>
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

          <Button type="submit" className="w-full" loading={loading} disabled={!agreed} rightIcon={<Icon.ArrowRight size={16} />}>
            Get OTP on WhatsApp
          </Button>
          <p className="text-center text-xs text-ink-500">
            Don't have WhatsApp?{" "}
            <button
              type="button"
              onClick={(e) => sendOtp(e as any, "voice")}
              className="link font-semibold"
              disabled={!agreed || loading || !form.mobile || !form.name || !form.email || !form.password}
            >
              Verify by phone call
            </button>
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
        <p className="mt-2 text-center text-xs text-ink-500">You'll verify your phone on the next step.</p>
      </div>
      )}

    </div>
  );
}
