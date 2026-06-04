// Screen 4 — Employer Landing
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Container, Section } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { PriceCard } from "@/components/ui/PriceCard";

const FEATURES = [
  { icon: <Icon.Sparkles />, title: "AI candidate matching", body: "Get a ranked shortlist with a Match Score per candidate. No endless inboxes." },
  { icon: <Icon.ShieldCheck />, title: "Verified candidates", body: "Profile completeness, mobile-OTP, and AI flags reduce noise." },
  { icon: <Icon.Calendar />, title: "Built-in interviews", body: "Schedule online or in-person, share details, and notify candidates instantly." },
  { icon: <Icon.Phone />, title: "WhatsApp + Email + Push", body: "Three-channel alerts mean candidates actually show up." },
  { icon: <Icon.TrendingUp />, title: "Funnel analytics", body: "See applied → shortlisted → hired drop-offs and fix what's broken." },
  { icon: <Icon.Wallet />, title: "Pay-as-you-go credits", body: "1 credit = 1 job post. Refunded automatically if a post is rejected." },
];

const STEPS = [
  { t: "Create your company", d: "60 seconds. Get verified by our team." },
  { t: "Post your first job", d: "Use 1 credit. AI ranks candidates instantly." },
  { t: "Hire", d: "Shortlist, interview, mark hired — all in one place." },
];

const LOGOS = ["Acme Pvt Ltd", "Trishul Tech", "Sona Logistics", "Vidya Edu", "NextGen Retail", "Bharat Health"];

const CREDIT_NOTE = "1 job = 9 credits · 1 number unlock = 1 credit · 1 CV = 2 credits";

export default function EmployerLanding() {
  const { data, isLoading } = useQuery({ queryKey: ["plans-employer"], queryFn: () => api("/api/plans?plan_type=employer") });
  // Only the v2 plan tiers (not featured-job add-ons) make up the pricing lineup.
  const plans = (data?.plans ?? []).filter((p: any) => p.payment_type === "plan_subscription");

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_70%_30%,rgba(31,67,240,0.45),transparent_60%)]" />
        <div className="absolute inset-0 bg-grid-faint bg-[size:32px_32px] opacity-10" />
        <Container className="relative py-14 md:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <Badge tone="accent">For employers</Badge>
              <h1 className="mt-4 font-display text-4xl font-bold leading-tight md:text-6xl text-balance">
                Hire 3× faster with <span className="text-gradient-brand">AI matching</span>
              </h1>
              <p className="mt-4 max-w-xl text-white/70 md:text-lg">
                Post a role, get ranked candidates, and close in days — not weeks. Verified profiles, three-channel alerts, and analytics built in.
              </p>
              <div className="mt-7 flex flex-wrap gap-2">
                <Button href="/register?role=employer" size="lg" variant="accent" rightIcon={<Icon.ArrowRight size={16} />}>Post a Job — free first credit</Button>
                <Button href="#pricing" size="lg" variant="outline" className="!border-white/20 !bg-white/10 !text-white hover:!bg-white/20">View pricing</Button>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-white/70">
                <div className="flex items-center gap-2"><Icon.Check className="text-success-500" /> No credit card to start</div>
                <div className="flex items-center gap-2"><Icon.Check className="text-success-500" /> India-first support</div>
                <div className="flex items-center gap-2"><Icon.Check className="text-success-500" /> GST invoice on every plan</div>
              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-0 -z-10 rounded-3xl bg-brand-gradient opacity-30 blur-3xl" />
              <div className="rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur md:p-7">
                <div className="flex items-center justify-between">
                  <div className="strip-title text-brand-300">Live shortlist</div>
                  <Badge tone="success">3 new today</Badge>
                </div>
                <div className="mt-4 space-y-3">
                  {[
                    { n: "Anjali R.", role: "Sales Executive", score: 92 },
                    { n: "Rahul M.", role: "Field Sales", score: 87 },
                    { n: "Priya K.", role: "Telecaller", score: 81 },
                  ].map((c) => (
                    <div key={c.n} className="flex items-center justify-between rounded-2xl border border-white/10 bg-ink-800/60 p-3">
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-full bg-brand-500/30 font-semibold text-brand-200">{c.n[0]}</div>
                        <div>
                          <div className="text-sm font-semibold">{c.n}</div>
                          <div className="text-xs text-white/60">{c.role}</div>
                        </div>
                      </div>
                      <Badge tone="brand">{c.score}% match</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* LOGO STRIP */}
      <section className="border-y border-ink-100 bg-white">
        <Container>
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-3 py-6 text-xs font-semibold uppercase tracking-wide text-ink-400 md:py-8">
            <span>Trusted by</span>
            {LOGOS.map((n) => <span key={n} className="text-ink-500">{n}</span>)}
          </div>
        </Container>
      </section>

      {/* FEATURES */}
      <Section eyebrow="Why employers choose us" title="Everything you need to hire confidently">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card-hover">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700">{f.icon}</div>
              <h3 className="mt-4 text-base font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-ink-600">{f.body}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* HOW IT WORKS */}
      <Section className="!pt-0" eyebrow="From signup to hire" title="A faster hiring funnel" description="Post → match → interview → hire. All in one place.">
        <div className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.t} className="relative card">
              <div className="text-5xl font-display font-bold text-brand-100">0{i + 1}</div>
              <div className="-mt-6 font-display text-lg font-semibold text-ink-900">{s.t}</div>
              <p className="mt-1 text-sm text-ink-600">{s.d}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* PRICING */}
      <Section id="pricing" className="!pt-0" eyebrow="Pricing" title="Plans for every hiring need" description="No validity, no expiry. GST invoice every time.">
        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-80 rounded-2xl" />
            ))}
          </div>
        ) : plans.length === 0 ? (
          <div className="card flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-ink-600">Plans are temporarily unavailable.</p>
            <Button href="/contact?side=employer" variant="outline">Talk to sales</Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((p: any) => (
              <PriceCard
                key={p.id}
                name={p.plan_name}
                price={Number(p.price)}
                listPrice={p.list_price ? Number(p.list_price) : null}
                contactSales={!!p.is_contact_sales}
                creditNote={p.is_credit_based ? CREDIT_NOTE : undefined}
                features={p.features ?? []}
                highlighted={p.tier === "most_popular"}
                badge={p.tier === "most_popular" ? "Most popular" : undefined}
                cta={p.is_contact_sales ? "Talk to sales" : "Get started"}
                onCta={() => (location.href = p.is_contact_sales ? "/contact?side=employer" : "/register?role=employer")}
              />
            ))}
          </div>
        )}
      </Section>

      {/* FINAL CTA */}
      <Section className="!pt-0">
        <div className="relative overflow-hidden rounded-3xl bg-brand-gradient p-8 text-white md:p-12">
          <div className="absolute -right-16 -bottom-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div className="relative grid gap-6 md:grid-cols-[1.5fr_1fr] md:items-center">
            <div>
              <h2 className="font-display text-2xl font-bold md:text-4xl">Ready to find your next great hire?</h2>
              <p className="mt-3 max-w-xl text-white/80">Get your first credit free. Post a job and meet your AI shortlist in minutes.</p>
            </div>
            <div className="flex flex-wrap gap-2 md:justify-end">
              <Button href="/register?role=employer" variant="accent" size="lg">Post a Job</Button>
              <Button href="/contact" variant="outline" size="lg" className="!border-white/30 !bg-white/10 !text-white hover:!bg-white/20">Talk to sales</Button>
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
