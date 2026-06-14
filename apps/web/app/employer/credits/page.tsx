// Screen 24 — Credits Purchase
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { payWithRazorpay } from "@/lib/razorpay";
import { Card } from "@/components/ui/Card";
import { Stat } from "@/components/ui/Stat";
import { PriceCard } from "@/components/ui/PriceCard";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { Icon } from "@/components/ui/Icon";

type Plan = { id: number; plan_name: string; price: number; credits?: number; payment_type?: string; features?: string[] };

export default function Credits() {
  const empQ = useQuery({ queryKey: ["emp-p"], queryFn: () => api("/api/employer/profile") });
  const plansQ = useQuery({ queryKey: ["emp-plans"], queryFn: () => api("/api/plans?plan_type=employer") });
  const credits: Plan[] = (plansQ.data?.plans ?? []).filter((p: Plan) => p.payment_type === "employer_credits");

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-ink-900">Buy credits</h1>
        <p className="mt-1 text-ink-600">1 credit = 1 job post. Buy in bulk to save.</p>
      </div>

      <div className="max-w-xs">
        <Stat label="Current balance" value={`${empQ.data?.employer?.credits ?? 0} credits`} icon={<Icon.Wallet size={18} />} />
      </div>

      {plansQ.isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-3xl" />)}</div>
      ) : credits.length === 0 ? (
        <Card><EmptyState icon={<Icon.Wallet />} title="No credit packs available" description="Credit packs aren't configured yet. Please check back soon." /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {credits.map((p, i) => (
            <PriceCard
              key={p.id}
              name={p.plan_name}
              price={p.price}
              duration={p.credits ? `${p.credits} credits` : null}
              features={p.features ?? []}
              cta="Buy now"
              highlighted={i === 1}
              onCta={() => payWithRazorpay({ plan_id: p.id, payment_type: "employer_credits" })}
            />
          ))}
        </div>
      )}
    </div>
  );
}
