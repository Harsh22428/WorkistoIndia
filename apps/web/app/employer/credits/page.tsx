// Screen 24 — Plans & Referrals (Pricing v3)
"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { usePaymentFlow } from "@/hooks/usePaymentFlow";
import { Card } from "@/components/ui/Card";
import { Stat } from "@/components/ui/Stat";
import { Button } from "@/components/ui/Button";
import { PriceCard } from "@/components/ui/PriceCard";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { Icon } from "@/components/ui/Icon";

type Plan = {
  id: number; plan_name: string; price: number; list_price?: number | null;
  tier?: string; is_contact_sales?: boolean; duration?: number | null;
  payment_type?: string; features?: string[];
};

type RedeemOption = { plan_id: number; name: string; tier: string; cost_credits: number; duration?: number | null };

const TIER_ORDER = ["free", "basic", "premium_post", "standard", "most_popular", "smart", "corporate", "assisted"];

function formatDate(iso?: string | null) {
  if (!iso) return null;
  try { return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); }
  catch { return null; }
}

export default function Plans() {
  const qc = useQueryClient();
  const [copied, setCopied] = useState(false);
  const { pay, qrModal } = usePaymentFlow();

  const entQ = useQuery({ queryKey: ["emp-entitlements"], queryFn: () => api("/api/employer/entitlements") });
  const plansQ = useQuery({ queryKey: ["emp-plans"], queryFn: () => api("/api/plans?plan_type=employer") });
  const refQ = useQuery({ queryKey: ["emp-referral"], queryFn: () => api("/api/employer/referral") });

  const redeem = useMutation({
    mutationFn: (tier: string) => api("/api/employer/redeem-referral", { method: "POST", body: JSON.stringify({ tier }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["emp-entitlements"] });
      qc.invalidateQueries({ queryKey: ["emp-referral"] });
    },
  });

  const activateFree = useMutation({
    mutationFn: (plan_id: number) => api("/api/employer/activate-free-plan", { method: "POST", body: JSON.stringify({ plan_id }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["emp-entitlements"] }),
  });

  const ent = entQ.data;
  const ref = refQ.data;
  const tiers: Plan[] = (plansQ.data?.plans ?? [])
    .filter((p: Plan) => p.payment_type === "plan_subscription")
    .sort((a: Plan, b: Plan) => TIER_ORDER.indexOf(a.tier ?? "") - TIER_ORDER.indexOf(b.tier ?? ""));

  const expiry = formatDate(ent?.plan_expiry);
  const balance = ref?.referral_credits ?? 0;

  function copyCode() {
    if (!ref?.referral_code) return;
    navigator.clipboard?.writeText(ref.referral_code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-ink-900">Plans &amp; referrals</h1>
        <p className="mt-1 text-ink-600">Self-contained plans — job posts + candidate database downloads (number + CV together). Promo pricing live now.</p>
      </div>

      {ent?.plan_expired && (
        <Card className="border-warning-100 bg-warning-50">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-warning-600"><Icon.Calendar size={18} /></span>
            <div>
              <p className="font-semibold text-ink-900">Your plan has expired</p>
              <p className="text-sm text-ink-600">Your job posts are hidden from listings until you renew. Pick a plan below to make them live again.</p>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Current plan" value={ent?.plan?.name ?? "Free"} icon={<Icon.Sparkles size={18} />} />
        <Stat label="Plan validity" value={expiry ?? "No expiry"} icon={<Icon.Calendar size={18} />} />
        <Stat label="Job posts left" value={ent?.unlimited_posts ? "Unlimited" : `${ent?.job_posts_remaining ?? 0}`} icon={<Icon.Briefcase size={18} />} />
        <Stat label="Database downloads left" value={`${ent?.downloads_remaining ?? 0}`} icon={<Icon.Phone size={18} />} />
      </div>

      {/* Referral program */}
      <Card>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-ink-900">
              <Icon.Star size={18} />
              <h2 className="font-semibold">Refer employers, earn free plans</h2>
            </div>
            <p className="mt-1 text-sm text-ink-600">
              Share your code. When a referred employer buys their first paid plan you earn <b>{ref?.credits_per_referral ?? 10} credits</b>.
              Redeem credits for a whole plan — leftover credits stay in your wallet.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <div className="rounded-xl border border-dashed border-ink-200 bg-ink-50 px-3 py-2 font-mono text-sm font-semibold text-ink-900">
                {ref?.referral_code ?? "—"}
              </div>
              <Button size="sm" variant="outline" onClick={copyCode}>{copied ? "Copied!" : "Copy code"}</Button>
            </div>
          </div>
          <div className="flex gap-3">
            <Stat label="Referral credits" value={`${balance}`} icon={<Icon.Wallet size={18} />} />
            <Stat label="Successful referrals" value={`${ref?.successful_referrals ?? 0}`} icon={<Icon.Users size={18} />} />
          </div>
        </div>

        {(ref?.redeem_options?.length ?? 0) > 0 && (
          <div className="mt-4 border-t border-ink-100 pt-4">
            <p className="mb-2 text-sm font-medium text-ink-700">Redeem credits for a plan</p>
            <div className="flex flex-wrap gap-2">
              {(ref!.redeem_options as RedeemOption[]).map((o) => {
                const affordable = balance >= o.cost_credits;
                return (
                  <Button
                    key={o.tier}
                    size="sm"
                    variant={affordable ? "primary" : "outline"}
                    disabled={!affordable || redeem.isPending}
                    onClick={() => redeem.mutate(o.tier)}
                  >
                    {o.name} · {o.cost_credits} credits
                  </Button>
                );
              })}
            </div>
            {redeem.isError && <p className="mt-2 text-sm text-danger-600">Couldn&apos;t redeem — not enough credits or plan unavailable.</p>}
            {redeem.isSuccess && <p className="mt-2 text-sm text-success-600">Plan redeemed! Your new plan is active.</p>}
          </div>
        )}
      </Card>

      {plansQ.isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-3xl" />)}</div>
      ) : tiers.length === 0 ? (
        <Card><EmptyState icon={<Icon.Wallet />} title="No plans available" description="Plans aren't configured yet. Please check back soon." /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {tiers.map((p) => {
            const isCurrent = ent?.plan?.id === p.id;
            return (
              <PriceCard
                key={p.id}
                name={p.plan_name}
                price={Number(p.price)}
                listPrice={p.list_price ? Number(p.list_price) : null}
                duration={p.duration ? `${p.duration} days` : null}
                contactSales={!!p.is_contact_sales}
                features={p.features ?? []}
                highlighted={p.tier === "most_popular"}
                badge={isCurrent ? "Current" : p.tier === "most_popular" ? "Most popular" : undefined}
                cta={
                  p.is_contact_sales ? "Talk to sales"
                  : Number(p.price) === 0 ? "Activate free"
                  : isCurrent ? "Renew plan"
                  : "Get this plan"
                }
                onCta={() => {
                  if (p.is_contact_sales) { location.href = "/contact?side=employer"; return; }
                  if (Number(p.price) === 0) { activateFree.mutate(p.id); return; }
                  pay({ plan_id: p.id, payment_type: "plan_subscription" }, {
                    onSuccess: () => qc.invalidateQueries({ queryKey: ["emp-entitlements"] }),
                  });
                }}
              />
            );
          })}
        </div>
      )}
      {qrModal}
    </div>
  );
}
