// Screen 26 — Partner Dashboard
"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { api } from "@/lib/api";
import { usePaymentFlow } from "@/hooks/usePaymentFlow";
import { Stat } from "@/components/ui/Stat";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

export default function PartnerHome() {
  const t = useTranslations("partner");
  const { data, refetch } = useQuery({ queryKey: ["partner-dash"], queryFn: () => api("/api/partner/dashboard") });
  const d: any = data ?? {};
  const isBd = d.role === "bd_partner";
  const isArc = d.role === "registration_partner";

  const [copied, setCopied] = useState(false);
  const refUrl = typeof window !== "undefined" && d.referral_code ? `${window.location.origin}/register?ref=${d.referral_code}` : "";

  // A referral code only earns once an admin has verified the partner, and a
  // rejected application may never get one at all — so the code and link stay
  // obscured until then rather than being handed out and later withdrawn.
  const verified = d.verification_status === "verified";
  const referralLocked = Boolean(data) && !verified;

  // ARC only: the one-time ₹299 activation fee. Someone who skipped it at
  // registration pays here, so leaving step 4 is never a dead end.
  const [payLoading, setPayLoading] = useState(false);
  const [payErr, setPayErr] = useState("");
  const { pay, qrModal } = usePaymentFlow();
  const needsActivation = isArc && data && d.activation_paid === false;

  async function payActivation() {
    setPayErr(""); setPayLoading(true);
    try {
      const { plans } = await api<{ plans: { id: number; plan_key: string }[] }>("/api/plans?plan_type=partner");
      const plan = (plans ?? []).find((p) => p.plan_key === "arc_activation");
      if (!plan) throw new Error("Activation plan is unavailable. Please contact support.");
      await pay(
        { plan_id: plan.id, payment_type: "arc_activation" },
        { onSuccess: () => refetch(), onDismiss: () => refetch(), onError: (m) => setPayErr(m) },
      );
    } catch (e: any) {
      setPayErr(e?.message ?? "Couldn't start the payment. Please try again.");
    } finally { setPayLoading(false); }
  }

  return (
    <div className="space-y-6">
      {/* Unfinished KYC — the account works, the paperwork is outstanding.
          This is the recovery path for a signup that didn't complete, so it
          leads the page rather than hiding below the stats. */}
      {data && d.kyc_complete === false && (
        <div className="rounded-2xl border border-warning-200 bg-warning-50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 font-semibold text-warning-900">
                <Icon.Document size={16} /> Finish your KYC to get verified
              </div>
              <p className="mt-1 text-sm text-warning-800">
                {(d.kyc_missing ?? []).length
                  ? `Still needed: ${(d.kyc_missing ?? []).join(", ")}.`
                  : "A few documents are still outstanding."}{" "}
                Your account stays active in the meantime.
              </p>
            </div>
            <Button href="/partner/complete-kyc" className="shrink-0">Complete now</Button>
          </div>
        </div>
      )}

      {/* Unpaid activation fee — the account exists but can't be verified
          until the one-time charge clears, so this leads the page. */}
      {needsActivation && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 font-semibold text-brand-900">
                <Icon.Wallet size={16} /> Activate your ARC account — ₹299 one-time
              </div>
              <p className="mt-1 text-sm text-brand-800">
                We verify your KYC documents once the activation charge is confirmed.
              </p>
              {payErr && <p className="mt-2 text-sm text-danger-700">{payErr}</p>}
            </div>
            <Button className="shrink-0" loading={payLoading} onClick={payActivation}>Pay ₹299</Button>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {isArc && (
          <>
            <Stat label={t("home.stats.candidates")} value={d.candidates_registered ?? 0} icon={<Icon.Users size={16}/>} tone="success" />
            <Stat label={t("home.stats.placements")} value={d.placements ?? 0} icon={<Icon.ShieldCheck size={16}/>} tone="brand" />
          </>
        )}
        {isBd && (
          <>
            <Stat label={t("home.stats.employers")} value={d.employers_added ?? 0} icon={<Icon.Building size={16}/>} tone="accent" />
            <Stat label={t("home.stats.employerLeads")} value={d.employer_leads_submitted ?? 0} icon={<Icon.Document size={16}/>} tone="accent" />
            <Stat label={t("home.stats.arcsReferred")} value={d.arcs_referred ?? 0} icon={<Icon.Users size={16}/>} tone="accent" />
          </>
        )}
        <Stat label={t("home.stats.pointsEarned")} value={(d.commission_earned ?? 0).toLocaleString("en-IN")} icon={<Icon.Sparkles size={16}/>} tone="success" />
        <Stat label={t("home.stats.pointsPending")} value={(d.pending_balance ?? 0).toLocaleString("en-IN")} icon={<Icon.Coins size={16}/>} tone="warning" />
      </div>

      {/* Referrals + quick actions */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          {isArc && (
            <>
              <CardHeader title={t("home.referralLink.title")} description={t("home.referralLink.description")} />
              <div className="relative">
                {/* Blurred and inert until verified — `select-none` and
                    `pointer-events-none` stop the code being read or copied
                    out from under the overlay. */}
                <div className={referralLocked ? "pointer-events-none select-none blur-sm" : undefined} aria-hidden={referralLocked}>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input value={refUrl} readOnly tabIndex={referralLocked ? -1 : undefined} className="input flex-1 font-mono text-sm" />
                    <Button
                      disabled={referralLocked}
                      onClick={() => { navigator.clipboard.writeText(refUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
                      leftIcon={<Icon.Check size={14} />}
                    >
                      {copied ? t("home.referralLink.copied") : t("home.referralLink.copy")}
                    </Button>
                  </div>
                  <div className="mt-3 text-sm text-ink-500">
                    {t("home.referralLink.codeLabel")}{" "}
                    <span className="font-display text-ink-900">{d.referral_code ?? "—"}</span>
                  </div>
                </div>

                {referralLocked && (
                  <div className="absolute inset-0 grid place-items-center rounded-xl bg-white/60 px-4 text-center">
                    <div>
                      <div className="flex items-center justify-center gap-2 font-semibold text-ink-900">
                        <Icon.Lock size={16} /> Unlocks once your account is verified
                      </div>
                      <p className="mt-1 text-sm text-ink-600">
                        {d.verification_status === "rejected"
                          ? "Your application wasn't approved. Update your KYC documents to re-apply."
                          : "We're reviewing your documents — usually within 12–24 hours."}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
          {isBd && (
            <>
              <CardHeader title={t("home.referralsHub.title")} description={t("home.referralsHub.description")} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Button href="/partner/refer-employer" variant="accent" leftIcon={<Icon.Briefcase size={14}/>}>{t("home.referralsHub.referEmployer")}</Button>
                <Button href="/partner/refer-arc" variant="outline" leftIcon={<Icon.Users size={14}/>}>{t("home.referralsHub.referArc")}</Button>
              </div>
            </>
          )}
        </Card>

        <Card>
          <CardHeader title={t("home.quickActions.title")} />
          <div className="space-y-2">
            {isArc && (
              <Button href="/partner/register-candidate" className="w-full" leftIcon={<Icon.Users size={14}/>}>{t("home.quickActions.registerCandidate")}</Button>
            )}
            {isBd && (
              <>
                <Button href="/partner/add-employer" variant="primary" className="w-full" leftIcon={<Icon.Building size={14}/>}>{t("home.quickActions.addEmployer")}</Button>
                <Button href="/partner/refer-employer" variant="accent" className="w-full" leftIcon={<Icon.Briefcase size={14}/>}>{t("home.quickActions.referEmployer")}</Button>
                <Button href="/partner/refer-arc" variant="outline" className="w-full" leftIcon={<Icon.Users size={14}/>}>{t("home.quickActions.referArc")}</Button>
              </>
            )}
            <Button href="/partner/withdraw" variant="soft" className="w-full" leftIcon={<Icon.Wallet size={14}/>}>{t("home.quickActions.withdraw")}</Button>
          </div>
        </Card>
      </div>

      {/* BD-only referral promo cards */}
      {isBd && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title={t("home.referEmployerCard.title")} description={t("home.referEmployerCard.description")} />
            <Button href="/partner/refer-employer" variant="accent" leftIcon={<Icon.Briefcase size={14}/>}>{t("home.referEmployerCard.action")}</Button>
          </Card>
          <Card>
            <CardHeader title={t("home.referArcCard.title")} description={t("home.referArcCard.description")} />
            <Button href="/partner/refer-arc" variant="outline" leftIcon={<Icon.Users size={14}/>}>{t("home.referArcCard.action")}</Button>
          </Card>
        </div>
      )}

      {qrModal}
    </div>
  );
}
