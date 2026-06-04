// Candidate plan tiers (Pricing v2) — see docs/PRD-pricing-plans.md.
// Intentionally separate from the employer pricing (apps/web/app/(public)/employers).
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Container, Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { PriceCard } from "@/components/ui/PriceCard";
import { Button } from "@/components/ui/Button";

const TIER_ORDER = ["free", "starter", "pro", "premium", "assisted"];

export default function CandidatePricing() {
  const { data, isLoading } = useQuery({ queryKey: ["candidate-tiers"], queryFn: () => api("/api/plans?plan_type=candidate") });
  const tiers = (data?.plans ?? [])
    .filter((p: any) => p.payment_type === "plan_subscription")
    .sort((a: any, b: any) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));

  return (
    <>
      <section className="relative overflow-hidden bg-white">
        <div className="absolute inset-0 bg-hero-glow" />
        <Container className="relative py-12 md:py-20">
          <div className="max-w-3xl">
            <Badge tone="brand">For candidates</Badge>
            <h1 className="mt-4 font-display text-4xl font-bold md:text-5xl text-balance">
              Get noticed and <span className="text-gradient-brand">hired faster</span>
            </h1>
            <p className="mt-4 text-base text-ink-600 md:text-lg">
              Start free. Upgrade to highlight your profile, get verified, and reach recruiters first. Pay once — no hidden charges.
            </p>
          </div>
        </Container>
      </section>

      <Section eyebrow="Pricing" title="Choose your plan">
        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-80 rounded-2xl" />
            ))}
          </div>
        ) : tiers.length === 0 ? (
          <div className="card flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-ink-600">Plans are temporarily unavailable.</p>
            <Button href="/contact?side=candidate" variant="outline">Contact us</Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {tiers.map((p: any) => (
              <PriceCard
                key={p.id}
                name={p.plan_name}
                price={Number(p.price)}
                contactSales={!!p.is_contact_sales}
                features={p.features ?? []}
                highlighted={p.tier === "pro"}
                badge={p.tier === "pro" ? "Best value" : undefined}
                cta={p.tier === "free" ? "Start free" : p.tier === "assisted" ? "Talk to us" : "Choose plan"}
                onCta={() => (location.href = p.tier === "assisted" ? "/contact?side=candidate" : "/register?role=candidate")}
              />
            ))}
          </div>
        )}
      </Section>

      <Section className="!pt-0">
        <div className="rounded-3xl border border-ink-100 bg-ink-50 p-8 text-center md:p-12">
          <h2 className="font-display text-2xl font-bold md:text-3xl">Every referral earns you 5 credits</h2>
          <p className="mx-auto mt-2 max-w-xl text-ink-600">Invite friends and redeem credits toward Premium (125 credits = Premium plan).</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button href="/register?role=candidate" variant="primary">Create free profile</Button>
            <Button href="/jobs" variant="outline">Browse jobs</Button>
          </div>
        </div>
      </Section>
    </>
  );
}
