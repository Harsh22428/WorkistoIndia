// Screen 13 — Plan & Profile Highlight (Pricing v2)
"use client";
import { useSearchParams } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { payWithRazorpay } from "@/lib/razorpay";
import { Card } from "@/components/ui/Card";
import { Stat } from "@/components/ui/Stat";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { PriceCard } from "@/components/ui/PriceCard";
import { Icon } from "@/components/ui/Icon";

type Plan = {
  id: number; plan_name: string; price: number; list_price?: number | null; tier?: string;
  is_contact_sales?: boolean; payment_type?: string; features?: string[];
  feature_flags?: Record<string, unknown>;
};

const TIER_ORDER = ["free", "starter", "pro", "premium", "assisted"];
const PREMIUM_CREDIT_PRICE = 125;

export default function Booster() {
  const justApplied = useSearchParams().get("applied") === "1";
  const entQ = useQuery({ queryKey: ["cand-entitlements"], queryFn: () => api("/api/candidate/entitlements") });
  const plansQ = useQuery({ queryKey: ["cand-tiers"], queryFn: () => api("/api/plans?plan_type=candidate") });
  const redeem = useMutation({
    mutationFn: () => api("/api/candidate/redeem-premium", { method: "POST" }),
    onSuccess: () => { entQ.refetch(); window.location.reload(); },
  });

  const ent = entQ.data;
  const credits = ent?.credits ?? 0;
  const tiers: Plan[] = (plansQ.data?.plans ?? [])
    .filter((p: Plan) => p.payment_type === "plan_subscription")
    .sort((a: Plan, b: Plan) => TIER_ORDER.indexOf(a.tier ?? "") - TIER_ORDER.indexOf(b.tier ?? ""));
  const expiry = ent?.highlight_expiry ? new Date(ent.highlight_expiry) : null;

  return (
    <div className="space-y-5">
      {justApplied && (
        <div className="flex items-start gap-3 rounded-2xl border border-success-200 bg-success-50 p-4">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-success-100 text-success-700"><Icon.Check size={16} /></span>
          <div>
            <div className="font-semibold text-ink-900">Application submitted — it&apos;s free!</div>
            <div className="text-sm text-ink-600">Want to get hired faster? Compare the plans below to boost your visibility with recruiters.</div>
          </div>
        </div>
      )}

      <div>
        <h1 className="text-xl font-bold text-ink-900">Your plan</h1>
        <p className="mt-1 text-ink-600">Highlight your profile, get verified, and reach recruiters first.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Current plan" value={ent?.plan?.name ?? "Free"} icon={<Icon.Sparkles size={18} />} />
        <Stat label="Credits" value={`${credits}`} icon={<Icon.Wallet size={18} />} />
        <Stat label="Highlight" value={ent?.highlighted ? (expiry ? `Until ${expiry.toLocaleDateString()}` : "Active") : "Off"} icon={<Icon.Rocket size={18} />} />
      </div>

      {credits >= PREMIUM_CREDIT_PRICE && (
        <Card variant="muted" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-semibold text-ink-900">Redeem {PREMIUM_CREDIT_PRICE} credits for Premium</div>
            <div className="text-sm text-ink-500">You have enough credits to unlock the Premium plan without paying.</div>
          </div>
          <button className="btn-primary btn-sm" onClick={() => redeem.mutate()} disabled={redeem.isPending}>
            {redeem.isPending ? "Redeeming…" : "Redeem now"}
          </button>
        </Card>
      )}

      {plansQ.isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-3xl" />)}</div>
      ) : tiers.length === 0 ? (
        <Card><EmptyState icon={<Icon.Rocket />} title="No plans available" description="Plans aren't configured yet. Please check back soon." /></Card>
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
                contactSales={!!p.is_contact_sales}
                features={p.features ?? []}
                highlighted={p.tier === "pro"}
                badge={isCurrent ? "Current" : p.tier === "pro" ? "Best value" : undefined}
                cta={
                  p.is_contact_sales ? "Talk to us"
                  : Number(p.price) === 0 ? "Included"
                  : isCurrent ? "Renew"
                  : "Choose plan"
                }
                onCta={() => {
                  if (p.is_contact_sales) { location.href = "/contact?side=candidate"; return; }
                  if (Number(p.price) === 0) return;
                  payWithRazorpay({ plan_id: p.id, payment_type: "plan_subscription" });
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
