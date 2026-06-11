"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";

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

const RESEND_COOLDOWN = 30;

export default function ArcRegister() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "", email: "", mobile: "", password: "",
    role: "registration_partner" as const,
  });
  const [showPwd, setShowPwd] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<"details" | "otp">("details");
  const [otp, setOtp] = useState("");
  const [channel, setChannel] = useState<"whatsapp" | "voice" | "sms" | null>(null);
  const [preferredChannel, setPreferredChannel] = useState<"whatsapp" | "voice">("whatsapp");
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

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
      router.push("/arc/login");
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  return (
    <div className="space-y-6">
      {step === "details" ? (
        <>
          <div>
            <Badge tone="success" className="mb-3">ARC (Authorized Registration Center)</Badge>
            <h1 className="font-display">Create your ARC account</h1>
            <p className="mt-1 text-sm text-ink-500">
              Already registered?{" "}
              <Link className="link font-semibold" href="/arc/login">Sign in to your dashboard</Link>
            </p>
          </div>

          <div className="card space-y-5">
            <form onSubmit={sendOtp} className="space-y-4">
              <div className="field">
                <label className="label">Full name</label>
                <input
                  className="input"
                  placeholder="Your full name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field">
                  <label className="label">Email</label>
                  <div className="relative">
                    <Icon.Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                    <input
                      className="input pl-10"
                      type="email"
                      placeholder="you@email.com"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="field">
                  <label className="label">Mobile (WhatsApp)</label>
                  <div className="relative">
                    <Icon.Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                    <input
                      className="input pl-10"
                      placeholder="+91 9xxxx xxxxx"
                      value={form.mobile}
                      onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="field">
                <label className="label">Password</label>
                <div className="relative">
                  <input
                    className="input pr-10"
                    type={showPwd ? "text" : "password"}
                    placeholder="At least 6 characters"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    required
                    minLength={6}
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

              <label className="flex items-start gap-2.5 text-sm text-ink-600">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink-300 text-brand-600 focus:ring-brand-500"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                />
                <span>
                  I agree to the{" "}
                  <Link href="/terms" className="link font-semibold">Terms &amp; Privacy Policy</Link>.
                </span>
              </label>

              {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

              <Button
                type="submit"
                className="w-full !bg-success-600 hover:!bg-success-700"
                loading={loading}
                disabled={!agreed}
                rightIcon={<Icon.ArrowRight size={16} />}
              >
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
          </div>
        </>
      ) : (
        <>
          <div>
            <Badge tone="success" className="mb-3">ARC (Authorized Registration Center)</Badge>
            <h1 className="font-display">Verify your phone</h1>
            <p className="mt-1 text-sm text-ink-500">
              {channel === "voice"
                ? <>You'll receive a <span className="font-semibold">phone call</span> on <span className="font-semibold text-ink-700">{form.mobile}</span> — listen for the 6-digit code.</>
                : <>We sent a 6-digit code via {channel === "whatsapp" ? "WhatsApp" : "SMS"} to <span className="font-semibold text-ink-700">{form.mobile}</span>.</>}
            </p>
          </div>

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

              <Button
                type="submit"
                className="w-full !bg-success-600 hover:!bg-success-700"
                loading={loading}
                disabled={otp.length !== 6}
              >
                Verify &amp; create ARC account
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
        </>
      )}

      <p className="text-center text-xs text-ink-500">
        By continuing you agree to the{" "}
        <Link href="/terms" className="link">Terms</Link> and{" "}
        <Link href="/privacy" className="link">Privacy Policy</Link>.
      </p>
    </div>
  );
}
