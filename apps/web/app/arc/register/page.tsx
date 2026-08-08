"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { isValidIndianMobile } from "@workisto/shared";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { MobileInput } from "@/components/ui/MobileInput";
import { Badge } from "@/components/ui/Badge";
import { PhotoField, readPhotoFile } from "@/components/ui/PhotoField";
import { supabase } from "@/lib/supabase";
import { usePaymentFlow } from "@/hooks/usePaymentFlow";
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
  arc_code_only_for_candidates: "That ARC referral code can only be used for candidate registration.",
};
function friendlyError(e: any): string {
  const code = e?.message ?? "";
  return ERROR_MESSAGES[code] ?? (code || "Something went wrong");
}

const RESEND_COOLDOWN = 30;

// Shown on the step-4 summary. The amount actually charged is ALWAYS read
// server-side from the `arc_activation` plan row (0039) — this constant is
// display only and never sent to the API.
const ACTIVATION_FEE = 299;

// The account is created before KYC is stored, so registration can succeed with
// the paperwork still outstanding (a failed document write, a dropped
// connection). The API says so via `setup_incomplete` instead of erroring, and
// the partner finishes at /partner/complete-kyc after signing in — nothing is
// re-typed and no one is told to register again.
type RegisterResult = { user: { id: number }; setup_incomplete?: { step: string; reason: string } };

// The two partner tracks this page can register. ARC = Authorized Registration
// Center (cyber cafés / Jan Seva Kendras); BD = Business Development (field
// sales bringing employers). Toggling swaps the DB role + the step-3 KYC form.
type PartnerType = "arc" | "bd";

// ARC centres pay a one-time activation fee after their documents are in; BD
// partners don't, so their flow ends at step 3.
const ARC_STEPS = [
  { n: 1, label: "Basic info" },
  { n: 2, label: "Verify" },
  { n: 3, label: "KYC documents" },
  { n: 4, label: "Activation" },
];
const BD_STEPS = ARC_STEPS.slice(0, 3);

type Step = 1 | 2 | 3 | 4;

function StepBar({ current, steps }: { current: Step; steps: typeof ARC_STEPS }) {
  const STEPS = steps;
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

export default function PartnerRegister() {
  const router = useRouter();
  const params = useSearchParams();
  const arcAadharFrontRef = useRef<HTMLInputElement>(null);
  const arcAadharBackRef = useRef<HTMLInputElement>(null);
  const arcPanPhotoRef = useRef<HTMLInputElement>(null);
  const arcBizRegPhotoRef = useRef<HTMLInputElement>(null);
  const bdAadharFrontRef = useRef<HTMLInputElement>(null);
  const bdAadharBackRef = useRef<HTMLInputElement>(null);
  const bdPanPhotoRef = useRef<HTMLInputElement>(null);

  // Partner track. Preselect from ?type=bd (used by the "Become a BD Partner"
  // CTA and the /register?role=bd_partner redirect). Defaults to ARC.
  const initialType: PartnerType =
    params.get("type") === "bd" || params.get("role") === "bd_partner" ? "bd" : "arc";
  const [partnerType, setPartnerType] = useState<PartnerType>(initialType);
  const isBd = partnerType === "bd";
  const role = isBd ? "bd_partner" : "registration_partner";

  const [form, setForm] = useState({ name: "", email: "", mobile: "", password: "", referral_code: params.get("ref") ?? "" });

  // ── ARC KYC ──
  const [kyc, setKyc] = useState({
    center_name: "",
    address: "",
    aadhar_number: "",
    aadhar_front_photo: "",      // base64 data-URL
    aadhar_front_photo_name: "", // filename for display
    aadhar_back_photo: "",
    aadhar_back_photo_name: "",
    pan_number: "",
    pan_photo: "",
    pan_photo_name: "",
    business_reg_photo: "",
    business_reg_photo_name: "",
    center_reg_number: "",
    gst_number: "",
  });

  // ── BD KYC ──
  const [bd, setBd] = useState({
    area_of_operation: "",
    aadhar_number: "",
    aadhar_front_photo: "",
    aadhar_front_photo_name: "",
    aadhar_back_photo: "",
    aadhar_back_photo_name: "",
    pan_number: "",
    pan_photo: "",
    pan_photo_name: "",
    company_name: "",
    gst_number: "",
    bank_account_name: "",
    bank_account_number: "",
    bank_ifsc: "",
  });

  const [showPwd, setShowPwd] = useState(false);
  const [aadharVisible, setAadharVisible] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<Step>(1);
  // Within step 2: WhatsApp (primary) first, email OTP as the fallback.
  const [verifyStage, setVerifyStage] = useState<"whatsapp" | "email">("whatsapp");
  const [otp, setOtp] = useState("");
  const [channel, setChannel] = useState<"whatsapp" | "sms" | null>(null);
  const [signupToken, setSignupToken] = useState("");
  const [emailOtp, setEmailOtp] = useState("");
  const [emailToken, setEmailToken] = useState("");
  const [emailWasAutoFallback, setEmailWasAutoFallback] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [payLoading, setPayLoading] = useState(false);
  const { pay, qrModal } = usePaymentFlow();

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  // ── Step 1 → 2: start verification ────────────────────────────────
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
      setStep(2);
    } catch (e: any) {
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

  // ── Photo pickers (shared 600 KB reader) ──────────────────────────
  function readPhoto(file: File, onDone: (dataUrl: string, name: string) => void) {
    readPhotoFile(file, onDone, setErr);
  }

  // Aadhaar is captured as two images — the front carries identity details,
  // the back the address and QR — so each side gets its own picker.
  function handleArcAadharFront(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) readPhoto(file, (d, n) => setKyc((k) => ({ ...k, aadhar_front_photo: d, aadhar_front_photo_name: n })));
  }
  function handleArcAadharBack(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) readPhoto(file, (d, n) => setKyc((k) => ({ ...k, aadhar_back_photo: d, aadhar_back_photo_name: n })));
  }
  function handleArcPanPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) readPhoto(file, (d, n) => setKyc((k) => ({ ...k, pan_photo: d, pan_photo_name: n })));
  }
  function handleArcBizRegPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) readPhoto(file, (d, n) => setKyc((k) => ({ ...k, business_reg_photo: d, business_reg_photo_name: n })));
  }
  function handleBdAadharFront(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) readPhoto(file, (d, n) => setBd((b) => ({ ...b, aadhar_front_photo: d, aadhar_front_photo_name: n })));
  }
  function handleBdAadharBack(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) readPhoto(file, (d, n) => setBd((b) => ({ ...b, aadhar_back_photo: d, aadhar_back_photo_name: n })));
  }
  function handleBdPanPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) readPhoto(file, (d, n) => setBd((b) => ({ ...b, pan_photo: d, pan_photo_name: n })));
  }

  // ── Step 4: activation fee ───────────────────────────────────────
  // The price is never sent from here. We look up the activation plan and pass
  // its id; /payment/create-order reads the amount from that row, so a tampered
  // client can't underpay.
  async function startActivationPayment() {
    setErr(""); setPayLoading(true);
    try {
      const { plans } = await api<{ plans: { id: number; plan_key: string }[] }>("/api/plans?plan_type=partner");
      const plan = (plans ?? []).find((p) => p.plan_key === "arc_activation");
      if (!plan) throw new Error("Activation plan is unavailable. Please contact support.");
      await pay(
        { plan_id: plan.id, payment_type: "arc_activation" },
        {
          // Admin verification of a UPI payment is not instant, so the usual
          // outcome is "submitted, pending review" — the dashboard reports the
          // activation state either way.
          onSuccess: () => router.push("/partner"),
          onDismiss: () => router.push("/partner"),
          onError: (m) => setErr(m),
        },
      );
    } catch (e: any) {
      setErr(e?.message ?? "Couldn't start the payment. Please try again.");
    } finally { setPayLoading(false); }
  }

  // ── Step 3 → done: submit registration ───────────────────────────
  async function submitKyc(e: React.FormEvent) {
    e.preventDefault();
    const tokens = {
      ...(signupToken ? { signup_token: signupToken } : {}),
      ...(emailToken ? { email_token: emailToken } : {}),
    };

    if (isBd) {
      if (!bd.area_of_operation || bd.area_of_operation.length < 2) {
        setErr("Please enter your area / city of operation."); return;
      }
      if (bd.aadhar_number.length !== 12) {
        setErr("Please enter your 12-digit Aadhaar number."); return;
      }
      if (!bd.aadhar_front_photo) {
        setErr("Please upload the front side of your Aadhaar card."); return;
      }
      if (!bd.aadhar_back_photo) {
        setErr("Please upload the back side of your Aadhaar card."); return;
      }
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(bd.pan_number)) {
        setErr("Please enter a valid PAN (e.g. ABCDE1234F)."); return;
      }
      if (!bd.pan_photo) {
        setErr("Please upload a photo of your PAN card."); return;
      }
      if (bd.gst_number && bd.gst_number.length !== 15) {
        setErr("GSTIN must be exactly 15 characters, or leave it blank."); return;
      }
      setErr(""); setLoading(true);
      try {
        const out = await api<RegisterResult>("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            ...form, role, ...tokens,
            bd_kyc: {
              area_of_operation: bd.area_of_operation,
              aadhar_number: bd.aadhar_number,
              aadhar_front_photo: bd.aadhar_front_photo,
              aadhar_back_photo: bd.aadhar_back_photo,
              pan_number: bd.pan_number,
              pan_photo: bd.pan_photo,
              company_name: bd.company_name || undefined,
              gst_number: bd.gst_number || undefined,
              bank_account_name: bd.bank_account_name || undefined,
              bank_account_number: bd.bank_account_number || undefined,
              bank_ifsc: bd.bank_ifsc || undefined,
            },
          }),
        });
        router.push(out?.setup_incomplete ? "/login?registered=1&finish_kyc=1" : "/login?registered=1");
      } catch (e: any) { setErr(friendlyError(e)); }
      finally { setLoading(false); }
      return;
    }

    // ── ARC ──
    // ArcKycSchema requires an address of at least 10 characters. Checked here
    // so a short one reads as "your address is too short" rather than the
    // server's generic validation_error.
    if (kyc.address.trim().length < 10) {
      setErr("Please enter the full centre address (shop no., street, area, city, state, PIN)."); return;
    }
    if (!kyc.aadhar_number || kyc.aadhar_number.length !== 12) {
      setErr("Please enter your 12-digit Aadhaar number."); return;
    }
    if (!kyc.aadhar_front_photo) {
      setErr("Please upload the front side of your Aadhaar card."); return;
    }
    if (!kyc.aadhar_back_photo) {
      setErr("Please upload the back side of your Aadhaar card."); return;
    }
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(kyc.pan_number)) {
      setErr("Please enter a valid PAN (e.g. ABCDE1234F)."); return;
    }
    if (!kyc.pan_photo) {
      setErr("Please upload a photo of your PAN card."); return;
    }
    if (!kyc.business_reg_photo) {
      setErr("Please upload your business registration document."); return;
    }
    if (kyc.gst_number && kyc.gst_number.length > 0 && kyc.gst_number.length !== 15) {
      setErr("GSTIN must be exactly 15 characters, or leave it blank."); return;
    }
    setErr(""); setLoading(true);
    try {
      const out = await api<RegisterResult>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          ...form, role, ...tokens,
          arc_kyc: {
            center_name: kyc.center_name || form.name,
            address: kyc.address,
            aadhar_number: kyc.aadhar_number,
            aadhar_front_photo: kyc.aadhar_front_photo,
            aadhar_back_photo: kyc.aadhar_back_photo,
            pan_number: kyc.pan_number,
            pan_photo: kyc.pan_photo,
            business_reg_photo: kyc.business_reg_photo,
            center_reg_number: kyc.center_reg_number || undefined,
            gst_number: kyc.gst_number || undefined,
          },
        }),
      });
      // KYC didn't store — send them to sign in and finish it there rather
      // than charging for an account whose documents aren't in.
      if (out?.setup_incomplete) {
        router.push("/arc/login?registered=1&finish_kyc=1");
        return;
      }
      // Step 4 charges the activation fee, and /payment/create-order needs a
      // session. The account was just created with these credentials, so sign
      // in here — the partner never sees a login screen mid-flow.
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: form.email.trim(),
        password: form.password,
      });
      if (signInErr) {
        // Account is real and documents are stored; only the fee is left. The
        // dashboard prompts for it after they sign in.
        router.push("/arc/login?registered=1&activate=1");
        return;
      }
      setStep(4);
    } catch (e: any) { setErr(friendlyError(e)); }
    finally { setLoading(false); }
  }

  // What is still stopping the KYC step from being submitted. The submit
  // button used to be `disabled` on the same conditions, which left people
  // stuck on a dead button with nothing saying why — the missing field was
  // often scrolled off-screen. The button now always submits, and this list is
  // shown above it so the gap is visible before clicking as well as after.
  const arcMissing = [
    !kyc.address.trim() && "Centre address",
    kyc.aadhar_number.length !== 12 && "Aadhaar number (12 digits)",
    !kyc.aadhar_front_photo && "Aadhaar front photo",
    !kyc.aadhar_back_photo && "Aadhaar back photo",
    !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(kyc.pan_number) && "PAN number",
    !kyc.pan_photo && "PAN card photo",
    !kyc.business_reg_photo && "Business registration document",
  ].filter(Boolean) as string[];

  const bdMissing = [
    !bd.area_of_operation.trim() && "Area of operation",
    bd.aadhar_number.length !== 12 && "Aadhaar number (12 digits)",
    !bd.aadhar_front_photo && "Aadhaar front photo",
    !bd.aadhar_back_photo && "Aadhaar back photo",
    !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(bd.pan_number) && "PAN number",
    !bd.pan_photo && "PAN card photo",
  ].filter(Boolean) as string[];

  function MissingList({ items }: { items: string[] }) {
    if (!items.length) return null;
    return (
      <div className="rounded-xl border border-ink-200 bg-ink-50 p-3 text-sm text-ink-600">
        <span className="font-medium text-ink-700">Still to fill in:</span>{" "}
        {items.join(", ")}.
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">
      <div>
        <Badge tone={isBd ? "brand" : "success"} className="mb-3">
          {isBd ? "BD Partner" : "ARC (Authorized Registration Center)"}
        </Badge>
        <div className="flex items-center justify-between">
          <h1 className="font-display text-xl">
            {step === 1 ? (isBd ? "Create your BD Partner account" : "Create your ARC account") :
             step === 2 ? (verifyStage === "email" ? "Verify your email" : "Verify your WhatsApp") :
             step === 3 ? "KYC documents" :
             "Activate your account"}
          </h1>
        </div>
        {step === 1 && (
          <p className="mt-1 text-sm text-ink-500">
            Already registered?{" "}
            <Link className="link font-semibold" href={isBd ? "/login" : "/arc/login"}>Sign in</Link>
          </p>
        )}
      </div>

      {/* Partner type toggle — only on step 1 (locks in once verification starts) */}
      {step === 1 && (
        <div className="grid grid-cols-2 gap-2">
          {([
            { t: "arc" as const, label: "ARC", desc: "Registration centre", icon: <Icon.Users size={18} /> },
            { t: "bd" as const, label: "BD Partner", desc: "Field sales / employers", icon: <Icon.Briefcase size={18} /> },
          ]).map((o) => {
            const active = partnerType === o.t;
            return (
              <button
                key={o.t}
                type="button"
                onClick={() => { setPartnerType(o.t); setErr(""); }}
                className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${active ? "border-brand bg-brand-50" : "border-ink-100 bg-white hover:border-ink-200"}`}
              >
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? "bg-brand text-white" : "bg-ink-100 text-ink-600"}`}>{o.icon}</span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-ink-900">{o.label}</span>
                  <span className="block text-xs text-ink-500">{o.desc}</span>
                </span>
                {active && <Icon.Check size={16} className="shrink-0 text-brand" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Step indicator */}
      <StepBar current={step} steps={isBd ? BD_STEPS : ARC_STEPS} />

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
                  <MobileInput
                    value={form.mobile}
                    onChange={(m) => setForm({ ...form, mobile: m })}
                    required
                  />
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

                <div className="field">
                  <label className="label">Referral code <span className="text-ink-400 font-normal">(optional)</span></label>
                  <input className="input font-mono uppercase" placeholder="BD Partner code"
                    maxLength={16}
                    value={form.referral_code}
                    onChange={(e) => setForm({ ...form, referral_code: e.target.value.toUpperCase() })} />
                  <p className="help">If a BD Partner referred you, enter their code.</p>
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
              {isBd
                ? "These details are used to verify you as a BD Partner. All information is kept confidential."
                : "These details are used to verify your centre. All information is kept confidential."}
            </p>
            <div className="card">
              {isBd ? (
                <form onSubmit={submitKyc} className="space-y-5">
                  {/* Area of operation */}
                  <div className="field">
                    <label className="label">Area / city of operation <span className="text-danger-600">*</span></label>
                    <input className="input" placeholder="e.g. Pune, Maharashtra"
                      value={bd.area_of_operation}
                      onChange={(e) => setBd({ ...bd, area_of_operation: e.target.value })}
                      required minLength={2} />
                    <p className="help">Where you plan to bring employers on board.</p>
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
                        value={bd.aadhar_number}
                        onChange={(e) => setBd({ ...bd, aadhar_number: e.target.value.replace(/\D/g, "").slice(0, 12) })}
                        required
                        autoComplete="off"
                      />
                      {bd.aadhar_number.length === 12 && (
                        <Icon.Check className="absolute right-3 top-1/2 -translate-y-1/2 text-success-600" size={16} />
                      )}
                    </div>
                  </div>

                  {/* Aadhaar card — both sides, captured separately */}
                  <PhotoField
                    label="Aadhaar front side"
                    dataUrl={bd.aadhar_front_photo}
                    name={bd.aadhar_front_photo_name}
                    inputRef={bdAadharFrontRef}
                    onPick={handleBdAadharFront}
                    onClear={() => setBd({ ...bd, aadhar_front_photo: "", aadhar_front_photo_name: "" })}
                    hint="Side with your photo, name and Aadhaar number"
                  />
                  <PhotoField
                    label="Aadhaar back side"
                    dataUrl={bd.aadhar_back_photo}
                    name={bd.aadhar_back_photo_name}
                    inputRef={bdAadharBackRef}
                    onPick={handleBdAadharBack}
                    onClear={() => setBd({ ...bd, aadhar_back_photo: "", aadhar_back_photo_name: "" })}
                    hint="Side with your address and QR code"
                  />

                  {/* PAN number */}
                  <div className="field">
                    <label className="label">PAN number <span className="text-danger-600">*</span></label>
                    <input className="input uppercase tracking-[0.12em]" placeholder="ABCDE1234F"
                      maxLength={10}
                      value={bd.pan_number}
                      onChange={(e) => setBd({ ...bd, pan_number: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10) })}
                      required />
                    <p className="help">10-character PAN printed on your PAN card.</p>
                  </div>

                  {/* PAN photo */}
                  <PhotoField
                    label="PAN card photo"
                    dataUrl={bd.pan_photo}
                    name={bd.pan_photo_name}
                    inputRef={bdPanPhotoRef}
                    onPick={handleBdPanPhoto}
                    onClear={() => setBd({ ...bd, pan_photo: "", pan_photo_name: "" })}
                    hint="Upload a clear photo of your PAN card"
                  />

                  {/* Company + GST (optional) */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="field">
                      <label className="label">Company / firm name <span className="text-ink-400 font-normal">(optional)</span></label>
                      <input className="input" placeholder="If you operate as an agency"
                        value={bd.company_name}
                        onChange={(e) => setBd({ ...bd, company_name: e.target.value })} />
                    </div>
                    <div className="field">
                      <label className="label">GSTIN <span className="text-ink-400 font-normal">(optional)</span></label>
                      <input className="input uppercase" placeholder="22AAAAA0000A1Z5"
                        maxLength={15}
                        value={bd.gst_number}
                        onChange={(e) => setBd({ ...bd, gst_number: e.target.value.toUpperCase().slice(0, 15) })} />
                    </div>
                  </div>

                  {/* Bank details */}
                  <div className="rounded-xl border border-ink-100 bg-ink-50/50 p-4 space-y-4">
                    <div className="text-sm font-semibold text-ink-700">Bank details for payouts</div>
                    <div className="field">
                      <label className="label">Account holder name</label>
                      <input className="input" placeholder="As per bank records"
                        value={bd.bank_account_name}
                        onChange={(e) => setBd({ ...bd, bank_account_name: e.target.value })} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="field">
                        <label className="label">Account number</label>
                        <input className="input" inputMode="numeric" placeholder="Bank account number"
                          value={bd.bank_account_number}
                          onChange={(e) => setBd({ ...bd, bank_account_number: e.target.value.replace(/\s/g, "").slice(0, 34) })} />
                      </div>
                      <div className="field">
                        <label className="label">IFSC code</label>
                        <input className="input uppercase" placeholder="HDFC0001234"
                          maxLength={11}
                          value={bd.bank_ifsc}
                          onChange={(e) => setBd({ ...bd, bank_ifsc: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11) })} />
                      </div>
                    </div>
                    <p className="help">You can also add/change bank details later from the Withdraw screen.</p>
                  </div>

                  {/* Verification notice */}
                  <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
                    <Icon.ShieldCheck size={16} className="shrink-0 mt-0.5 text-amber-600" />
                    <span>Your account will be reviewed within <strong>12–24 hours</strong>. You'll get a message once approved.</span>
                  </div>

                  {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

                  <MissingList items={bdMissing} />

                  <Button type="submit" className="w-full !bg-success-600 hover:!bg-success-700"
                    loading={loading}
                    rightIcon={<Icon.ArrowRight size={16} />}>
                    Create BD Partner account
                  </Button>
                </form>
              ) : (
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

                  {/* Aadhaar card — both sides, captured separately */}
                  <PhotoField
                    label="Aadhaar front side"
                    dataUrl={kyc.aadhar_front_photo}
                    name={kyc.aadhar_front_photo_name}
                    inputRef={arcAadharFrontRef}
                    onPick={handleArcAadharFront}
                    onClear={() => setKyc({ ...kyc, aadhar_front_photo: "", aadhar_front_photo_name: "" })}
                    hint="Side with your photo, name and Aadhaar number"
                  />
                  <PhotoField
                    label="Aadhaar back side"
                    dataUrl={kyc.aadhar_back_photo}
                    name={kyc.aadhar_back_photo_name}
                    inputRef={arcAadharBackRef}
                    onPick={handleArcAadharBack}
                    onClear={() => setKyc({ ...kyc, aadhar_back_photo: "", aadhar_back_photo_name: "" })}
                    hint="Side with your address and QR code"
                  />

                  {/* PAN number */}
                  <div className="field">
                    <label className="label">PAN number <span className="text-danger-600">*</span></label>
                    <input className="input uppercase tracking-[0.12em]" placeholder="ABCDE1234F"
                      maxLength={10}
                      value={kyc.pan_number}
                      onChange={(e) => setKyc({ ...kyc, pan_number: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10) })}
                      required />
                    <p className="help">10-character PAN printed on your PAN card.</p>
                  </div>

                  {/* PAN photo */}
                  <PhotoField
                    label="PAN card photo"
                    dataUrl={kyc.pan_photo}
                    name={kyc.pan_photo_name}
                    inputRef={arcPanPhotoRef}
                    onPick={handleArcPanPhoto}
                    onClear={() => setKyc({ ...kyc, pan_photo: "", pan_photo_name: "" })}
                    hint="Upload a clear photo of your PAN card"
                  />

                  {/* Business registration document */}
                  <PhotoField
                    label="Business registration document"
                    dataUrl={kyc.business_reg_photo}
                    name={kyc.business_reg_photo_name}
                    inputRef={arcBizRegPhotoRef}
                    onPick={handleArcBizRegPhoto}
                    onClear={() => setKyc({ ...kyc, business_reg_photo: "", business_reg_photo_name: "" })}
                    hint="Upload your CSC certificate, Shops & Estab. licence, or similar"
                  />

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

                  {/* Verification notice */}
                  <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
                    <Icon.ShieldCheck size={16} className="shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      Next: a one-time <strong>₹{ACTIVATION_FEE}</strong> activation charge. Your account is then
                      reviewed within <strong>12–24 hours</strong> and you&apos;ll get a message once approved.
                    </span>
                  </div>

                  {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

                  {/* Says where it goes, not what it does internally: this
                      creates the account AND moves straight on to step 4, so
                      "Create ARC account" left the payment step a surprise. */}
                  <MissingList items={arcMissing} />

                  <Button type="submit" className="w-full !bg-success-600 hover:!bg-success-700"
                    loading={loading}
                    rightIcon={<Icon.ArrowRight size={16} />}>
                    Continue to payment — ₹{ACTIVATION_FEE}
                  </Button>
                </form>
              )}
            </div>
          </motion.div>
        )}

        {/* ── Step 4: one-time activation fee (ARC only) ────────────────── */}
        {step === 4 && (
          <motion.div key="step4" variants={slideVariants} initial="enter" animate="center" exit="exit"
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
            <div className="space-y-4">
              <div className="rounded-xl border border-success-200 bg-success-50 p-3 text-sm text-success-800">
                <div className="flex items-center gap-2 font-semibold">
                  <Icon.Check size={16} /> Account created and documents received
                </div>
                <p className="mt-1">One last step — the one-time activation charge.</p>
              </div>

              <div className="rounded-2xl border border-ink-200 p-5">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-ink-700">ARC account activation</span>
                  <span className="font-display text-3xl font-bold text-ink-900">₹{ACTIVATION_FEE}</span>
                </div>
                <p className="mt-1 text-xs text-ink-500">One-time charge · not a subscription</p>
                <ul className="mt-4 space-y-2 text-sm text-ink-600">
                  {[
                    "KYC verification by our team within 12–24 hours",
                    "Your own ARC referral code to register candidates",
                    "Access to the partner dashboard and earnings",
                  ].map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <span className="mt-0.5 text-success-600"><Icon.Check size={14} /></span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <Icon.ShieldCheck size={16} className="mt-0.5 shrink-0 text-amber-600" />
                <span>
                  Pay by UPI, then enter the transaction ID. We verify it against our bank statement and
                  activate your account — usually within <strong>12–24 hours</strong>.
                </span>
              </div>

              {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

              <Button className="w-full !bg-success-600 hover:!bg-success-700"
                loading={payLoading}
                onClick={startActivationPayment}
                rightIcon={<Icon.ArrowRight size={16} />}>
                Pay ₹{ACTIVATION_FEE} to activate
              </Button>

              {/* Never a dead end: the account and documents are already saved,
                  so leaving now just means paying from the dashboard later. */}
              <button type="button" onClick={() => router.push("/partner")}
                className="w-full text-center text-sm text-ink-500 hover:text-ink-700">
                I&apos;ll pay later — go to my dashboard
              </button>
            </div>
          </motion.div>
        )}

      </AnimatePresence>

      {qrModal}

      <p className="text-center text-xs text-ink-500">
        By continuing you agree to the{" "}
        <Link href="/terms" className="link">Terms</Link> and{" "}
        <Link href="/privacy" className="link">Privacy Policy</Link>.
      </p>
    </div>
  );
}
