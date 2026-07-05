"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { motion, AnimatePresence } from "framer-motion";

// Primary verification channel. When true (default once WhatsApp Business is
// live) signup verifies over WhatsApp first and only falls back to email OTP if
// WhatsApp delivery fails or the user has no WhatsApp. Set
// NEXT_PUBLIC_WHATSAPP_OTP_PRIMARY=false to revert to email-only verification.
const WHATSAPP_OTP_PRIMARY = process.env.NEXT_PUBLIC_WHATSAPP_OTP_PRIMARY !== "false";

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

const RESEND_COOLDOWN = 30;
const MAX_PHOTO_BYTES = 600_000; // 600 KB limit

const STEPS = [
  { n: 1, label: "Basic info" },
  { n: 2, label: "Verify" },
  { n: 3, label: "KYC documents" },
];

function StepBar({ current }: { current: 1 | 2 | 3 }) {
  return (
    <div className="flex items-center gap-0">
      {STEPS.map((s, i) => (
        <div key={s.n} className="flex items-center">
          <div className="flex flex-col items-center gap-1">
            <div className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold transition-colors ${
              s.n < current ? "bg-success-600 text-white" :
              s.n === current ? "bg-success-600 text-white ring-4 ring-success-100" :
              "bg-ink-100 text-ink-400"
            }`}>
              {s.n < current ? <Icon.Check size={14} /> : s.n}
            </div>
            <span className={`text-[10px] font-medium ${s.n === current ? "text-success-700" : "text-ink-400"}`}>{s.label}</span>
          </div>
          {i < STEPS.length - 1 && (
            <div className={`mb-4 mx-2 h-px w-12 transition-colors ${s.n < current ? "bg-success-400" : "bg-ink-200"}`} />
          )}
        </div>
      ))}
    </div>
  );
}

const slideVariants = {
  enter: { opacity: 0, x: 24 },
  center: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
};

export default function ArcRegister() {
  const router = useRouter();
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    name: "", email: "", mobile: "", password: "",
    role: "registration_partner" as const,
  });
  const [kyc, setKyc] = useState({
    center_name: "",
    address: "",
    aadhar_number: "",
    center_reg_number: "",
    gst_number: "",
    center_photo: "",    // base64 data-URL
    center_photo_name: "", // filename for display
  });

  const [showPwd, setShowPwd] = useState(false);
  const [aadharVisible, setAadharVisible] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  // Within step 2: WhatsApp (primary) first, email OTP as the fallback.
  const [verifyStage, setVerifyStage] = useState<"whatsapp" | "email">("whatsapp");
  const [otp, setOtp] = useState("");
  const [channel, setChannel] = useState<"whatsapp" | "sms" | null>(null);
  const [signupToken, setSignupToken] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [emailToken, setEmailToken] = useState("");
  // True when we landed on the email stage because WhatsApp delivery failed.
  const [emailWasAutoFallback, setEmailWasAutoFallback] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  // ── Step 1 → 2: start verification ────────────────────────────────
  async function submitDetails(e: React.FormEvent) {
    e.preventDefault();
    if (!agreed) { setErr("Please accept the Terms & Privacy Policy to continue."); return; }
    setErr(""); setLoading(true);
    try {
      if (WHATSAPP_OTP_PRIMARY) {
        await startWhatsApp();
      } else {
        await startEmailFallback(false);
      }
      setStep(2);
    } catch (e: any) {
      // WhatsApp delivery failed at the send step → fall back to email.
      if (WHATSAPP_OTP_PRIMARY) {
        try { await startEmailFallback(true); setStep(2); }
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
    setVerifyStage("whatsapp");
    setOtp("");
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

  async function verifyWhatsApp(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setLoading(true);
    try {
      const { signup_token } = await api<{ verified: true; signup_token: string }>(
        "/api/auth/verify-otp",
        { method: "POST", body: JSON.stringify({ mobile: form.mobile, otp }) },
      );
      setSignupToken(signup_token);
      setEmailToken("");
      setStep(3);
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  // ── Email (fallback) ──────────────────────────────────────────────
  async function startEmailFallback(auto: boolean) {
    await api("/api/auth/send-email-otp", {
      method: "POST",
      body: JSON.stringify({ email: form.email }),
    });
    setEmailWasAutoFallback(auto);
    setVerifyStage("email");
    setEmailOtp("");
    setResendIn(RESEND_COOLDOWN);
  }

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
      await api("/api/auth/send-email-otp", { method: "POST", body: JSON.stringify({ email: form.email }) });
      setResendIn(RESEND_COOLDOWN);
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  async function verifyEmail(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setLoading(true);
    try {
      const { email_token } = await api<{ verified: true; email_token: string }>(
        "/api/auth/verify-email-otp",
        { method: "POST", body: JSON.stringify({ email: form.email, otp: emailOtp }) },
      );
      setEmailToken(email_token);
      setSignupToken("");
      setStep(3);
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  // ── Step 3: photo picker ──────────────────────────────────────────
  function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      setErr("Photo must be under 600 KB. Resize or compress it first."); return;
    }
    setErr("");
    const reader = new FileReader();
    reader.onload = () => setKyc((k) => ({
      ...k,
      center_photo: reader.result as string,
      center_photo_name: file.name,
    }));
    reader.readAsDataURL(file);
  }

  // ── Step 3 → done: submit registration ───────────────────────────
  async function submitKyc(e: React.FormEvent) {
    e.preventDefault();
    if (!kyc.aadhar_number || kyc.aadhar_number.length !== 12) {
      setErr("Please enter your 12-digit Aadhaar number."); return;
    }
    if (kyc.gst_number && kyc.gst_number.length > 0 && kyc.gst_number.length !== 15) {
      setErr("GSTIN must be exactly 15 characters, or leave it blank."); return;
    }
    setErr(""); setLoading(true);
    try {
      await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          ...(signupToken ? { signup_token: signupToken } : {}),
          ...(emailToken ? { email_token: emailToken } : {}),
          arc_kyc: {
            center_name: kyc.center_name || form.name,
            address: kyc.address,
            aadhar_number: kyc.aadhar_number,
            center_reg_number: kyc.center_reg_number || undefined,
            gst_number: kyc.gst_number || undefined,
            center_photo: kyc.center_photo || undefined,
          },
        }),
      });
      router.push("/arc/login?registered=1");
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  // ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">
      <div>
        <Badge tone="success" className="mb-3">ARC (Authorized Registration Center)</Badge>
        <div className="flex items-center justify-between">
          <h1 className="font-display text-xl">
            {step === 1 ? "Create your ARC account" :
             step === 2 ? (verifyStage === "email" ? "Verify your email" : "Verify your WhatsApp") :
             "KYC documents"}
          </h1>
        </div>
        {step === 1 && (
          <p className="mt-1 text-sm text-ink-500">
            Already registered?{" "}
            <Link className="link font-semibold" href="/arc/login">Sign in</Link>
          </p>
        )}
      </div>

      {/* Step indicator */}
      <StepBar current={step} />

      <AnimatePresence mode="wait">

        {/* ── STEP 1: Basic details ── */}
        {step === 1 && (
          <motion.div key="step1" variants={slideVariants} initial="enter" animate="center" exit="exit"
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
            <div className="card space-y-5">
              <form onSubmit={submitDetails} className="space-y-4">
                <div className="field">
                  <label className="label">Full name</label>
                  <input className="input" placeholder="Your full name"
                    value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="field">
                    <label className="label">Email</label>
                    <div className="relative">
                      <Icon.Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                      <input className="input pl-10" type="email" placeholder="you@email.com"
                        value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                    </div>
                  </div>
                  <div className="field">
                    <label className="label">Mobile (WhatsApp)</label>
                    <div className="relative">
                      <Icon.Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                      <input className="input pl-10" placeholder="+91 9xxxx xxxxx"
                        value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} required />
                    </div>
                  </div>
                </div>

                <div className="field">
                  <label className="label">Password</label>
                  <div className="relative">
                    <input className="input pr-10" type={showPwd ? "text" : "password"}
                      placeholder="At least 6 characters" value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={6} />
                    <button type="button" onClick={() => setShowPwd((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-400 hover:text-ink-700"
                      aria-label="Toggle password">
                      <Icon.Eye size={16} />
                    </button>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-sm text-ink-600">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink-300 text-brand-600"
                    checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                  <span>I agree to the{" "}
                    <Link href="/terms" className="link font-semibold">Terms &amp; Privacy Policy</Link>.
                  </span>
                </label>

                {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

                <Button type="submit" className="w-full !bg-success-600 hover:!bg-success-700"
                  loading={loading} disabled={!agreed} rightIcon={<Icon.ArrowRight size={16} />}>
                  {WHATSAPP_OTP_PRIMARY ? "Get WhatsApp verification code" : "Get email verification code"}
                </Button>
                <p className="text-center text-xs text-ink-500">
                  {WHATSAPP_OTP_PRIMARY
                    ? "We'll send a 6-digit code to your WhatsApp to confirm it's you."
                    : "We'll send a 6-digit code to your email to confirm it's you."}
                </p>
              </form>
            </div>
          </motion.div>
        )}

        {/* ── STEP 2: Verify (WhatsApp primary, email fallback) ── */}
        {step === 2 && (
          <motion.div key="step2" variants={slideVariants} initial="enter" animate="center" exit="exit"
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
            {verifyStage === "whatsapp" ? (
              <>
                <p className="mb-4 text-sm text-ink-500">
                  We sent a 6-digit code via {channel === "sms" ? "SMS" : "WhatsApp"} to <span className="font-semibold text-ink-700">{form.mobile}</span>.
                </p>
                <div className="card space-y-5">
                  <form onSubmit={verifyWhatsApp} className="space-y-4">
                    <div className="field">
                      <label className="label">WhatsApp verification code</label>
                      <input className="input text-center text-lg tracking-[0.5em]" inputMode="numeric"
                        autoComplete="one-time-code" maxLength={6} placeholder="------"
                        value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        autoFocus required />
                      <p className="help">
                        Didn't get it?{" "}
                        {resendIn > 0 ? <span className="text-ink-400">Resend in {resendIn}s</span> : (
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

                    <Button type="submit" className="w-full !bg-success-600 hover:!bg-success-700"
                      loading={loading} disabled={otp.length !== 6} rightIcon={<Icon.ArrowRight size={16} />}>
                      Verify &amp; continue
                    </Button>
                    <button type="button" onClick={() => { setStep(1); setErr(""); }}
                      className="w-full text-center text-sm text-ink-500 hover:text-ink-700">
                      ← Edit my details
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <>
                {emailWasAutoFallback && (
                  <div className="mb-4 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
                    We couldn't reach you on WhatsApp, so we emailed your code instead.
                  </div>
                )}
                <p className="mb-4 text-sm text-ink-500">
                  We sent a 6-digit code to <span className="font-semibold text-ink-700">{form.email}</span>. Check your inbox (and spam).
                </p>
                <div className="card space-y-5">
                  <form onSubmit={verifyEmail} className="space-y-4">
                    <div className="field">
                      <label className="label">Email verification code</label>
                      <input className="input text-center text-lg tracking-[0.5em]" inputMode="numeric"
                        autoComplete="one-time-code" maxLength={6} placeholder="------"
                        value={emailOtp} onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        autoFocus required />
                      <p className="help">
                        Didn't get it?{" "}
                        {resendIn > 0 ? <span className="text-ink-400">Resend in {resendIn}s</span> : (
                          <button type="button" onClick={resendEmail} className="link font-semibold" disabled={loading}>
                            Resend code
                          </button>
                        )}
                      </p>
                    </div>

                    {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

                    <Button type="submit" className="w-full !bg-success-600 hover:!bg-success-700"
                      loading={loading} disabled={emailOtp.length !== 6} rightIcon={<Icon.ArrowRight size={16} />}>
                      Verify &amp; continue
                    </Button>
                    <button type="button" onClick={() => { setStep(1); setErr(""); }}
                      className="w-full text-center text-sm text-ink-500 hover:text-ink-700">
                      ← Edit my details
                    </button>
                  </form>
                </div>
              </>
            )}
          </motion.div>
        )}

        {/* ── STEP 3: KYC documents ── */}
        {step === 3 && (
          <motion.div key="step3" variants={slideVariants} initial="enter" animate="center" exit="exit"
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
            <p className="mb-4 text-sm text-ink-500">
              These details are used to verify your centre. All information is kept confidential.
            </p>
            <div className="card">
              <form onSubmit={submitKyc} className="space-y-5">

                {/* Centre name */}
                <div className="field">
                  <label className="label">Centre name <span className="text-ink-400 font-normal">(optional — defaults to your name)</span></label>
                  <input className="input" placeholder="e.g. Sharma Jan Seva Kendra"
                    value={kyc.center_name}
                    onChange={(e) => setKyc({ ...kyc, center_name: e.target.value })} />
                </div>

                {/* Address */}
                <div className="field">
                  <label className="label">Centre address <span className="text-danger-600">*</span></label>
                  <textarea className="input min-h-[80px] resize-none" placeholder="Shop no., street, city, state, PIN"
                    value={kyc.address}
                    onChange={(e) => setKyc({ ...kyc, address: e.target.value })}
                    required minLength={10} rows={3} />
                  <p className="help">Full address — at least 10 characters.</p>
                </div>

                {/* Aadhaar */}
                <div className="field">
                  <label className="label flex items-center justify-between">
                    <span>Aadhaar number <span className="text-danger-600">*</span></span>
                    <button type="button" onClick={() => setAadharVisible((v) => !v)}
                      className="flex items-center gap-1 text-xs text-ink-400 hover:text-ink-700">
                      <Icon.Eye size={13} /> {aadharVisible ? "Hide" : "Show"}
                    </button>
                  </label>
                  <div className="relative">
                    <input
                      className="input tracking-[0.18em]"
                      type={aadharVisible ? "text" : "password"}
                      inputMode="numeric"
                      placeholder="xxxx xxxx xxxx"
                      maxLength={12}
                      value={kyc.aadhar_number}
                      onChange={(e) => setKyc({ ...kyc, aadhar_number: e.target.value.replace(/\D/g, "").slice(0, 12) })}
                      required
                      autoComplete="off"
                    />
                    {kyc.aadhar_number.length === 12 && (
                      <Icon.Check className="absolute right-3 top-1/2 -translate-y-1/2 text-success-600" size={16} />
                    )}
                  </div>
                  <p className="help">12-digit number printed on your Aadhaar card</p>
                </div>

                {/* Registration number + GST side by side */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="field">
                    <label className="label">Centre registration no. <span className="text-ink-400 font-normal">(optional)</span></label>
                    <input className="input" placeholder="CSC ID / JSK No. / Shop Reg. No."
                      value={kyc.center_reg_number}
                      onChange={(e) => setKyc({ ...kyc, center_reg_number: e.target.value })} />
                    <p className="help">CSC, Jan Seva Kendra, or Shops &amp; Estab. number</p>
                  </div>
                  <div className="field">
                    <label className="label">GSTIN <span className="text-ink-400 font-normal">(optional)</span></label>
                    <input className="input uppercase" placeholder="22AAAAA0000A1Z5"
                      maxLength={15}
                      value={kyc.gst_number}
                      onChange={(e) => setKyc({ ...kyc, gst_number: e.target.value.toUpperCase().slice(0, 15) })} />
                    <p className="help">Leave blank if not registered for GST</p>
                  </div>
                </div>

                {/* Centre photo */}
                <div className="field">
                  <label className="label">Centre photo <span className="text-ink-400 font-normal">(optional — max 600 KB)</span></label>
                  <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp"
                    className="hidden" onChange={handlePhoto} />

                  {kyc.center_photo ? (
                    <div className="flex items-center gap-3 rounded-xl border border-success-200 bg-success-50 p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={kyc.center_photo} alt="Centre" className="h-14 w-14 rounded-lg object-cover" />
                      <div className="flex-1 min-w-0">
                        <div className="truncate text-sm font-medium text-ink-900">{kyc.center_photo_name}</div>
                        <div className="text-xs text-success-700 flex items-center gap-1 mt-0.5">
                          <Icon.Check size={12} /> Photo uploaded
                        </div>
                      </div>
                      <button type="button" onClick={() => setKyc({ ...kyc, center_photo: "", center_photo_name: "" })}
                        className="rounded-lg p-1.5 text-ink-400 hover:bg-danger-50 hover:text-danger-600">
                        <Icon.X size={16} />
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => photoInputRef.current?.click()}
                      className="flex w-full items-center gap-3 rounded-xl border-2 border-dashed border-ink-200 p-4 text-left hover:border-success-400 hover:bg-success-50 transition-colors">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-100 text-ink-400">
                        <Icon.Upload size={20} />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-ink-700">Upload a photo of your centre</div>
                        <div className="text-xs text-ink-400">JPG, PNG or WebP · Max 600 KB</div>
                      </div>
                    </button>
                  )}
                </div>

                {/* Verification notice */}
                <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
                  <Icon.ShieldCheck size={16} className="shrink-0 mt-0.5 text-amber-600" />
                  <span>Your account will be reviewed within <strong>24–48 hours</strong>. You'll get a message once approved.</span>
                </div>

                {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

                <Button type="submit" className="w-full !bg-success-600 hover:!bg-success-700"
                  loading={loading}
                  disabled={!kyc.address || kyc.aadhar_number.length !== 12}
                  rightIcon={<Icon.ArrowRight size={16} />}>
                  Create ARC account
                </Button>
              </form>
            </div>
          </motion.div>
        )}

      </AnimatePresence>

      <p className="text-center text-xs text-ink-500">
        By continuing you agree to the{" "}
        <Link href="/terms" className="link">Terms</Link> and{" "}
        <Link href="/privacy" className="link">Privacy Policy</Link>.
      </p>
    </div>
  );
}
