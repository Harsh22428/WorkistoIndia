// Screen 5 — Career Services
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Container, Section } from "@/components/ui/Section";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { PriceCard } from "@/components/ui/PriceCard";
import { Button } from "@/components/ui/Button";

const PERKS = [
  { icon: <Icon.Document />, title: "ATS Resume Generator", body: "Pick from Simple, Modern or Corporate templates. Download a recruiter-ready PDF." },
  { icon: <Icon.TrendingUp />, title: "Resume Analyzer", body: "Score your resume out of 100 with section-wise feedback." },
  { icon: <Icon.Rocket />, title: "Profile Booster", body: "Get 10× visibility for 7/15/30 days — your profile surfaces above non-boosted candidates." },
];

export default function Services() {
  const { data, isLoading } = useQuery({ queryKey: ["plans-candidate"], queryFn: () => api("/api/plans?plan_type=candidate") });
  // Career-services page lists à-la-carte tools only; subscription tiers live on /pricing.
  const plans = (data?.plans ?? []).filter((p: any) => p.payment_type !== "plan_subscription");

  return (
    <>
      <section className="relative overflow-hidden bg-white">
        <div className="absolute inset-0 bg-hero-glow" />
        <Container className="relative py-12 md:py-20">
          <div className="max-w-3xl">
            <Badge tone="brand">Career Services</Badge>
            <h1 className="mt-4 font-display text-4xl font-bold md:text-5xl text-balance">
              Tools that help you <span className="text-gradient-brand">get hired faster</span>
            </h1>
            <p className="mt-4 text-base text-ink-600 md:text-lg">
              Unlock recruiter-ready resume tools, analytics on your profile, and visibility boosts. All in INR. No subscriptions — pay only for what you need.
            </p>
          </div>
        </Container>
      </section>

      <Section eyebrow="What's inside" title="Premium tools, fair pricing">
        <div className="grid gap-4 md:grid-cols-3">
          {PERKS.map((p) => (
            <div key={p.title} className="card-hover">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700">{p.icon}</div>
              <h3 className="mt-4 text-base font-semibold">{p.title}</h3>
              <p className="mt-2 text-sm text-ink-600">{p.body}</p>
            </div>
          ))}
        </div>
      </Section>

      {(isLoading || plans.length > 0) && (
        <Section className="!pt-0" eyebrow="Pricing" title="Pick a plan">
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton h-72 rounded-2xl" />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {plans.map((p: any, i: number) => (
                <PriceCard
                  key={p.id}
                  name={p.plan_name}
                  price={Number(p.price)}
                  duration={p.duration ? `${p.duration} days` : null}
                  features={p.features ?? []}
                  highlighted={i === 1}
                  badge={i === 1 ? "Best value" : undefined}
                  cta="Buy now"
                  onCta={() => (location.href = "/candidate/booster")}
                />
              ))}
            </div>
          )}
        </Section>
      )}

      <Section className="!pt-0">
        <div className="rounded-3xl border border-ink-100 bg-ink-50 p-8 text-center md:p-12">
          <h2 className="font-display text-2xl font-bold md:text-3xl">Not sure where to start?</h2>
          <p className="mx-auto mt-2 max-w-xl text-ink-600">Run the free Resume Analyzer first — it tells you exactly what to fix and which plan would help most.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button href="/candidate/analyzer" variant="primary">Run free analyzer</Button>
            <Button href="/jobs" variant="outline">Browse jobs</Button>
          </div>
        </div>
      </Section>
    </>
  );
}
