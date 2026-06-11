"use client";
import { Container, Section } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";

const STEPS = [
  { icon: <Icon.Users />, title: "Sign up as a partner", body: "Pick Registration or BD. Submit basic KYC." },
  { icon: <Icon.Sparkles />, title: "Get your dashboard", body: "Get a referral link and a partner ID card." },
  { icon: <Icon.Wallet />, title: "Earn & withdraw", body: "Track commissions and request payouts to your bank." },
];

export default function PartnerProgramPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-ink-900 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_30%_30%,rgba(16,185,129,0.35),transparent_60%)]" />
        <Container className="relative py-14 md:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <Badge tone="success">Partner Program</Badge>
              <h1 className="mt-4 font-display text-4xl font-bold leading-tight md:text-6xl text-balance">
                Earn with <span className="text-gradient-brand">Workistoindia</span>
              </h1>
              <p className="mt-4 max-w-xl text-white/70 md:text-lg">
                Run a cyber café or sell to local businesses? Bring users to Workistoindia and earn commissions on every qualifying event.
              </p>
              <div className="mt-7 flex flex-wrap gap-2">
                <Button href="/arc/register" size="lg" variant="primary" rightIcon={<Icon.ArrowRight size={16} />}>Become an ARC (Authorized Registration Center)</Button>
                <Button href="/register?role=bd_partner" size="lg" variant="outline" className="!border-white/20 !bg-white/10 !text-white hover:!bg-white/20">Become a BD Partner</Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { v: "₹10k+", l: "Avg monthly earning" },
                { v: "30%", l: "Top tier commission" },
                { v: "T+2", l: "Withdrawal SLA" },
                { v: "24×7", l: "Partner support" },
              ].map((s) => (
                <div key={s.l} className="rounded-2xl border border-white/10 bg-white/5 p-5 text-center backdrop-blur">
                  <div className="font-display text-2xl font-bold md:text-3xl">{s.v}</div>
                  <div className="mt-1 text-xs text-white/70">{s.l}</div>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>
  {/* 
        <Section eyebrow="Two ways to earn" title="Pick your partner role">
          <div className="grid gap-4 md:grid-cols-2">
            <TierCard
              title="ARC (Authorized Registration Center)"
              lead="For cyber cafés & Jan Seva Kendras"
              tone="green"
              icon={<Icon.Users />}
              tiers={REG_TIERS}
              ctaHref="/register?role=registration_partner"
              ctaLabel="Become an ARC (Authorized Registration Center)"
            />
            <TierCard
              title="BD Partner"
              lead="For field sales bringing employers"
              tone="brand"
              icon={<Icon.Briefcase />}
              tiers={BD_TIERS}
              ctaHref="/register?role=bd_partner"
              ctaLabel="Become a BD Partner"
            />
          </div>
        </Section> */}

      <Section className="!pt-0" eyebrow="How it works" title="Onboard in minutes, earn forever">
        <div className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <div key={s.title} className="card relative h-full">
              <div className="absolute -top-3 -left-2 grid h-8 w-8 place-items-center rounded-xl bg-brand text-white shadow-pop font-display text-sm font-bold">{i + 1}</div>
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">{s.icon}</div>
              <h3 className="mt-4">{s.title}</h3>
              <p className="mt-2 text-sm text-ink-600">{s.body}</p>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
