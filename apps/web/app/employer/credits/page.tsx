// Screen 24 — Plans & Credits (Pricing v2)
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { payWithRazorpay } from "@/lib/razorpay";
import { Card } from "@/components/ui/Card";
import { Stat } from "@/components/ui/Stat";
import { PriceCard } from "@/components/ui/PriceCard";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { Icon } from "@/components/ui/Icon";

type Plan = {
  id: number; plan_name: string; price: number; list_price?: number | null;
  tier?: string; is_credit_based?: boolean; is_contact_sales?: boolean;
  payment_type?: string; features?: string[];
};

const TIER_ORDER = ["free", "basic", "standard", "most_popular", "smart", "corporate", "assisted"];
const CREDIT_NOTE = "1 job = 9 credits · 1 unlock = 1 credit · 1 CV = 2 credits";

export default function Credits() {
  const entQ = useQuery({ queryKey: ["emp-entitlements"], queryFn: () => api("/api/employer/entitlements") });
  const plansQ = useQuery({ queryKey: ["emp-plans"], queryFn: () => api("/api/plans?plan_type=employer") });

  const ent = entQ.data;
  const tiers: Plan[] = (plansQ.data?.plans ?? [])
    .filter((p: Plan) => p.payment_type === "plan_subscription")
    .sort((a: Plan, b: Plan) => TIER_ORDER.indexOf(a.tier ?? "") - TIER_ORDER.indexOf(b.tier ?? ""));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-ink-900">Plans &amp; credits</h1>
        <p className="mt-1 text-ink-600">No validity, no expiry. Quota plans grant fixed posts/unlocks; credit plans spend per the cost table.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Current plan" value={ent?.plan?.name ?? "Free"} icon={<Icon.Sparkles size={18} />} />
        <Stat label="Credits" value={`${ent?.credits ?? 0}`} icon={<Icon.Wallet size={18} />} />
        <Stat label="Job posts left" value={`${ent?.job_posts_remaining ?? 0}`} icon={<Icon.Briefcase size={18} />} />
        <Stat label="Number unlocks left" value={`${ent?.unlocks_remaining ?? 0}`} icon={<Icon.Phone size={18} />} />
      </div>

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
                contactSales={!!p.is_contact_sales}
                creditNote={p.is_credit_based ? CREDIT_NOTE : undefined}
                features={p.features ?? []}
                highlighted={p.tier === "most_popular"}
                badge={isCurrent ? "Current" : p.tier === "most_popular" ? "Most popular" : undefined}
                cta={
                  p.is_contact_sales ? "Talk to sales"
                  : Number(p.price) === 0 ? "Included"
                  : isCurrent ? "Buy again"
                  : "Get this plan"
                }
                onCta={() => {
                  if (p.is_contact_sales) { location.href = "/contact?side=employer"; return; }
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
