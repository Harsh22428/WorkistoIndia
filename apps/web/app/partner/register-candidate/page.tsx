// Screen 27 — Partner: Register Candidate
"use client";
import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { MobileInput } from "@/components/ui/MobileInput";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

const EMPTY = { name: "", email: "", mobile: "", skills: "", location: "", password: "" };

// Primary verification channel — WhatsApp first, email OTP as the fallback.
// Mirrors the partner signup flow in /arc/register.
const WHATSAPP_OTP_PRIMARY = process.env.NEXT_PUBLIC_WHATSAPP_OTP_PRIMARY !== "false";
const RESEND_COOLDOWN = 30;

const ERROR_MESSAGES: Record<string, string> = {
  validation_error: "Please check the details and try again.",
  otp_rate_limited: "Too many code requests. Please wait a few minutes before trying again.",
  otp_delivery_failed: "We couldn't deliver the code. Check the number/email and try again.",
  otp_not_found: "No code found. Please request a new one.",
  otp_expired: "That code has expired. Request a new one.",
  otp_invalid: "Incorrect code. Please try again.",
  otp_attempts_exceeded: "Too many incorrect attempts. Request a new code.",
  verification_required: "Please verify the candidate's WhatsApp or email to continue.",
  email_already_registered: "This email is already registered.",
  mobile_already_registered: "This mobile number is already registered.",
  signup_token_required: "Phone verification expired. Please verify again.",
  signup_token_expired: "Phone verification expired. Please verify again.",
  signup_token_invalid: "Phone verification failed. Please verify again.",
  signup_token_mobile_mismatch: "Phone number changed. Please verify the new number.",
  email_token_required: "Email verification expired. Please verify again.",
  email_token_expired: "Email verification expired. Please verify again.",
  email_token_invalid: "Email verification failed. Please verify again.",
  email_token_mismatch: "Email changed. Please verify the new address.",
};
function friendlyError(e: any): string {
  const code = e?.message ?? "";
  return ERROR_MESSAGES[code] ?? (code || "Something went wrong");
}

export default function RegCand() {
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Step within the form: 1 = details, 2 = verify OTP.
  const [step, setStep] = useState<1 | 2>(1);
  const [verifyStage, setVerifyStage] = useState<"whatsapp" | "email">("whatsapp");
  const [channel, setChannel] = useState<"whatsapp" | "sms">("whatsapp");
  const [emailWasAutoFallback, setEmailWasAutoFallback] = useState(false);
  const [otp, setOtp] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const register = useMutation({
    mutationFn: (tokens: { signup_token?: string; email_token?: string }) =>
      api("/api/partner/register-candidate", {
        method: "POST",
        body: JSON.stringify({
          name: f.name,
          email: f.email,
          mobile: f.mobile,
          location: f.location,
          password: f.password,
          skills: f.skills.split(",").map((s) => s.trim()).filter(Boolean),
          ...tokens,
        }),
      }),
  });

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  function validate() {
    const er: Record<string, string> = {};
    if (!f.name.trim()) er.name = "Name is required";
    if (!/^\S+@\S+\.\S+$/.test(f.email)) er.email = "Enter a valid email";
    if (!/^\d{10}$/.test(f.mobile)) er.mobile = "Enter a 10-digit mobile number";
    if (f.password.length < 6) er.password = "Password must be at least 6 characters";
    setErrors(er);
    return Object.keys(er).length === 0;
  }

  // ── Step 1 → 2: start verification ──────────────────────────────────
  async function submitDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setErr(""); setBusy(true);
    try {
      if (WHATSAPP_OTP_PRIMARY) {
        await startWhatsApp();
      } else {
        await startEmail(false);
      }
      setStep(2);
    } catch (e1: any) {
      if (WHATSAPP_OTP_PRIMARY) {
        try { await startEmail(true); setStep(2); }
        catch (e2: any) { setErr(friendlyError(e2)); }
      } else {
        setErr(friendlyError(e1));
      }
    } finally { setBusy(false); }
  }

  async function startWhatsApp() {
    const res = await api<{ sent: true; channel: "whatsapp" | "voice" | "sms" }>(
      "/api/auth/send-otp",
      { method: "POST", body: JSON.stringify({ mobile: f.mobile, channel: "whatsapp" }) },
    );
    setChannel(res.channel === "sms" ? "sms" : "whatsapp");
    setVerifyStage("whatsapp");
    setOtp("");
    setResendIn(RESEND_COOLDOWN);
  }

  async function startEmail(auto: boolean) {
    await api("/api/auth/send-email-otp", { method: "POST", body: JSON.stringify({ email: f.email }) });
    setEmailWasAutoFallback(auto);
    setVerifyStage("email");
    setEmailOtp("");
    setResendIn(RESEND_COOLDOWN);
  }

  async function resend() {
    if (resendIn > 0 || busy) return;
    setErr(""); setBusy(true);
    try {
      if (verifyStage === "whatsapp") await startWhatsApp();
      else await startEmail(emailWasAutoFallback);
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setBusy(false); }
  }

  async function switchToEmail() {
    if (busy) return;
    setErr(""); setBusy(true);
    try { await startEmail(false); }
    catch (e: any) { setErr(friendlyError(e)); }
    finally { setBusy(false); }
  }

  // ── Step 2 → done: verify + register ───────────────────────────────
  async function verifyAndRegister(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      let tokens: { signup_token?: string; email_token?: string };
      if (verifyStage === "whatsapp") {
        const { signup_token } = await api<{ verified: true; signup_token: string }>(
          "/api/auth/verify-otp",
          { method: "POST", body: JSON.stringify({ mobile: f.mobile, otp }) },
        );
        tokens = { signup_token };
      } else {
        const { email_token } = await api<{ verified: true; email_token: string }>(
          "/api/auth/verify-email-otp",
          { method: "POST", body: JSON.stringify({ email: f.email, otp: emailOtp }) },
        );
        tokens = { email_token };
      }
      await register.mutateAsync(tokens);
    } catch (e2: any) {
      setErr(friendlyError(e2));
    } finally { setBusy(false); }
  }

  function reset() {
    register.reset();
    setF(EMPTY);
    setErrors({});
    setStep(1);
    setOtp(""); setEmailOtp(""); setErr(""); setResendIn(0);
    setVerifyStage("whatsapp");
  }

  const codeVal = verifyStage === "whatsapp" ? otp : emailOtp;
  const setCode = (v: string) => {
    const digits = v.replace(/\D/g, "").slice(0, 6);
    if (verifyStage === "whatsapp") setOtp(digits); else setEmailOtp(digits);
  };

  return (
    <Card className="max-w-lg">
      <CardHeader title="Register a candidate" description="Sign up a job seeker. You earn 1 point once they're registered." />

      {register.isSuccess ? (
        <div className="rounded-2xl border border-success-100 bg-success-50 p-5 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-success-100 text-success-600">
            <Icon.Check size={24} />
          </div>
          <div className="font-semibold text-ink-900">Candidate registered</div>
          <p className="mt-1 text-sm text-ink-600">You earned 1 point. Points are redeemable for gifts — check them under Points.</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button size="sm" onClick={reset}>Register another</Button>
            <Button size="sm" variant="outline" href="/partner/commissions">View points</Button>
          </div>
        </div>
      ) : step === 1 ? (
        <form className="space-y-4" onSubmit={submitDetails}>
          <Input label="Full name" value={f.name} onChange={set("name")} error={errors.name} required />
          <div className="grid gap-4 md:grid-cols-2">
            <MobileInput label="Mobile" value={f.mobile} onChange={(m) => setF({ ...f, mobile: m })} error={errors.mobile} required />
            <Input label="Email" type="email" value={f.email} onChange={set("email")} error={errors.email} required />
          </div>
          <Input label="Skills" value={f.skills} onChange={set("skills")} hint="Comma separated, e.g. Sales, Tally, Excel" />
          <Input label="Location" value={f.location} onChange={set("location")} placeholder="City" />
          <Input
            label="Password"
            type="password"
            value={f.password}
            onChange={set("password")}
            error={errors.password}
            hint="The candidate uses this to log in. Share it with them."
            required
          />

          <div className="flex items-center gap-3">
            <Button type="submit" loading={busy} rightIcon={<Icon.ArrowRight size={16} />}>
              {WHATSAPP_OTP_PRIMARY ? "Send verification code" : "Send email code"}
            </Button>
            {err && <span className="text-sm text-danger-600">{err}</span>}
          </div>
          <p className="text-xs text-ink-500">We'll send a 6-digit code to the candidate to confirm their number.</p>
        </form>
      ) : (
        <form className="space-y-4" onSubmit={verifyAndRegister}>
          {emailWasAutoFallback && verifyStage === "email" && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              We couldn't reach the candidate on WhatsApp, so we emailed the code instead.
            </div>
          )}
          <p className="text-sm text-ink-500">
            {verifyStage === "whatsapp"
              ? <>We sent a 6-digit code via {channel === "sms" ? "SMS" : "WhatsApp"} to <span className="font-semibold text-ink-700">{f.mobile}</span>.</>
              : <>We sent a 6-digit code to <span className="font-semibold text-ink-700">{f.email}</span>.</>}
          </p>

          <div className="field">
            <label className="label">Verification code</label>
            <input
              className="input text-center text-lg tracking-[0.5em]"
              inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="------"
              value={codeVal} onChange={(e) => setCode(e.target.value)} autoFocus required
            />
            <p className="help">
              Didn't get it?{" "}
              {resendIn > 0 ? <span className="text-ink-400">Resend in {resendIn}s</span> : (
                <button type="button" onClick={resend} className="link font-semibold" disabled={busy}>Resend code</button>
              )}
              {verifyStage === "whatsapp" && (
                <>
                  {" · "}
                  <button type="button" onClick={switchToEmail} className="link font-semibold" disabled={busy}>
                    Not on WhatsApp? Get the code by email
                  </button>
                </>
              )}
            </p>
          </div>

          {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

          <div className="flex items-center gap-3">
            <Button type="submit" loading={busy} disabled={codeVal.length !== 6} rightIcon={<Icon.ArrowRight size={16} />}>
              Verify &amp; register
            </Button>
            <button type="button" onClick={() => { setStep(1); setErr(""); }} className="text-sm text-ink-500 hover:text-ink-700">
              ← Edit details
            </button>
          </div>
        </form>
      )}
    </Card>
  );
}
