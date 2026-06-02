// Screen 13 — Profile Booster
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { payWithRazorpay } from "@/lib/razorpay";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { PriceCard } from "@/components/ui/PriceCard";
import { Icon } from "@/components/ui/Icon";

type Plan = {
  id: number;
  plan_name: string;
  price: number;
  duration?: number;
  payment_type?: string;
  features?: string[];
};

export default function Booster() {
  const plansQ = useQuery({ queryKey: ["boost-plans"], queryFn: () => api("/api/plans?plan_type=candidate") });
  const profileQ = useQuery({ queryKey: ["candidate-profile"], queryFn: () => api("/api/candidate/profile") });

  const boosts: Plan[] = (plansQ.data?.plans ?? []).filter((p: Plan) => p.payment_type === "profile_boost");
  const profile = profileQ.data?.profile;
  const isBoosted = !!profile?.boost_status;
  const expiry = profile?.boost_expiry ? new Date(profile.boost_expiry) : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-ink-900">Profile booster</h1>
        <p className="mt-1 text-ink-600">Appear at the top of recruiter searches. More views means more interviews.</p>
      </div>

      {isBoosted && (
        <Card variant="muted" className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-success-50 text-success-600">
            <Icon.Rocket size={20} />
          </span>
          <div>
            <div className="font-semibold text-ink-900">Your profile is boosted</div>
            <div className="text-sm text-ink-500">
              {expiry ? `Active until ${expiry.toLocaleDateString()}` : "Active"}
            </div>
          </div>
        </Card>
      )}

      {plansQ.isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-3xl" />)}
        </div>
      ) : boosts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon.Rocket />}
            title="No boost plans available"
            description="Boost plans aren't configured yet. Please check back soon."
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {boosts.map((p, i) => (
            <PriceCard
              key={p.id}
              name={p.plan_name}
              price={p.price}
              duration={p.duration ? `${p.duration} days` : null}
              features={p.features ?? []}
              cta={isBoosted ? "Extend boost" : "Boost now"}
              highlighted={i === 1}
              onCta={() => payWithRazorpay({ plan_id: p.id, payment_type: "profile_boost" })}
            />
          ))}
        </div>
      )}
    </div>
  );
}
