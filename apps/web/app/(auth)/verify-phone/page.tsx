"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

export default function VerifyPhonePage() {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/candidate";
  const [hasExistingPhone, setHasExistingPhone] = useState(false);
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      const phone = data.user?.phone ?? "";
      if (phone) {
        setMobile(`+${phone.replace(/^\+/, "")}`);
        setHasExistingPhone(true);
      }
    })();
  }, []);

  async function sendOtp() {
    setErr(""); setLoading(true);
    try {
      // Google users have no phone on their auth account: use updateUser to attach + send OTP.
      // Phone-only/password users may already have an unverified phone: same path works (phone_change).
      const { error } = await supabase.auth.updateUser({ phone: mobile });
      if (error) throw error;
      setOtpSent(true);
    } catch (e: any) {
      setErr(e?.message ?? "Failed to send OTP");
    } finally { setLoading(false); }
  }

  async function verifyOtp() {
    setErr(""); setLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ phone: mobile, token: otp, type: "phone_change" });
      if (error) throw error;
      await api("/api/auth/mark-mobile-verified", { method: "POST", body: JSON.stringify({}) });
      router.replace(next);
    } catch (e: any) {
      setErr(e?.message ?? "Verification failed");
    } finally { setLoading(false); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display">Verify your phone</h1>
        <p className="mt-1 text-sm text-ink-500">
          We require a verified mobile number for every account. We'll send a 6-digit code to your phone.
        </p>
      </div>

      <div className="card space-y-4">
        <div className="field">
          <label className="label">Mobile number</label>
          <div className="relative">
            <Icon.Phone className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
            <input
              className="input pl-10"
              placeholder="+91 9xxxx xxxxx"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              disabled={otpSent || (hasExistingPhone && !otpSent && !!mobile)}
            />
          </div>
          <p className="help">Include country code (e.g. +91 for India).</p>
        </div>

        {otpSent && (
          <div className="field">
            <label className="label">Enter OTP</label>
            <input
              className="input tracking-[0.4em] text-center"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="● ● ● ● ● ●"
            />
          </div>
        )}

        {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

        {!otpSent ? (
          <Button onClick={sendOtp} loading={loading} className="w-full" disabled={!mobile}>
            Send OTP
          </Button>
        ) : (
          <div className="space-y-2">
            <Button onClick={verifyOtp} loading={loading} className="w-full" disabled={otp.length !== 6}>
              Verify & continue
            </Button>
            <button
              type="button"
              onClick={() => { setOtp(""); setOtpSent(false); }}
              className="w-full text-xs text-ink-500 hover:text-ink-700"
            >
              Change number
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
