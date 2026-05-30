// Screen 1 — Homepage
"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { Container, Section, Skeleton } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { JobCard } from "@/components/ui/JobCard";
import { HomeSplash } from "@/components/HomeSplash";

const CATEGORIES = [
  { name: "Sales & BD", slug: "sales", count: 4200, icon: <Icon.TrendingUp /> },
  { name: "Customer Support", slug: "support", count: 3100, icon: <Icon.Phone /> },
  { name: "Delivery & Logistics", slug: "delivery", count: 2800, icon: <Icon.Briefcase /> },
  { name: "Field & Operations", slug: "operations", count: 2100, icon: <Icon.MapPin /> },
  { name: "Software / IT", slug: "tech", count: 1900, icon: <Icon.Sparkles /> },
  { name: "Healthcare", slug: "health", count: 1400, icon: <Icon.ShieldCheck /> },
  { name: "Retail & Cashier", slug: "retail", count: 1200, icon: <Icon.Wallet /> },
  { name: "Telecaller / BPO", slug: "bpo", count: 1100, icon: <Icon.Bell /> },
];

const STEPS = [
  { icon: <Icon.Users />, title: "Create your profile", body: "Add your skills, experience and a phone number — that's all to get started." },
  { icon: <Icon.Sparkles />, title: "Get AI-matched jobs", body: "Our engine ranks jobs by your skills, experience, salary and location." },
  { icon: <Icon.Rocket />, title: "Apply in one tap", body: "Track every application — Applied, Viewed, Shortlisted, Hired — in one place." },
];

const TESTIMONIALS = [
  { name: "Anjali R.", role: "Sales Executive · Pune", q: "I got 3 interviews in a week. The Hindi UI made it easy for my parents to help me." },
  { name: "Karan S.", role: "Delivery Lead · Indore", q: "Loved the WhatsApp alerts. I never missed an update from a recruiter." },
  { name: "Prerna T.", role: "Customer Support · Delhi", q: "The free resume analyzer told me exactly what to fix. Got hired the next month." },
];

export default function HomePage() {
  const router = useRouter();
  const [q, setQ] = useState(""); const [loc, setLoc] = useState("");
  const { data, isLoading } = useQuery({ queryKey: ["home-jobs"], queryFn: () => api("/api/jobs?limit=6") });

  return (
    <>
      <HomeSplash />
      {/* HERO */}
      <section className="relative overflow-hidden bg-white">
        <div className="absolute inset-0 bg-hero-glow" />
        <div className="absolute inset-x-0 -bottom-24 h-48 bg-grid-faint bg-[size:32px_32px] opacity-50" />
        <Container className="relative pt-12 pb-16 md:pt-20 md:pb-24">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div className="animate-fade-in-up">
              <Badge tone="brand" icon={<Icon.Sparkles size={12} />}>AI-powered hiring for India</Badge>
              <h1 className="mt-4 font-display text-4xl font-bold leading-[1.1] text-ink-900 md:text-6xl text-balance">
                Find <span className="bg-brand-gradient bg-clip-text text-transparent">the right job</span>, faster.
              </h1>
              <p className="mt-5 max-w-xl text-base text-ink-600 md:text-lg text-pretty">
                Workistoindia matches your resume to thousands of jobs across India — with smart alerts on Email, WhatsApp and Push. Free for candidates, always.
              </p>

              <form
                onSubmit={(e) => { e.preventDefault(); const p = new URLSearchParams(); if (q) p.set("q", q); if (loc) p.set("location", loc); router.push(`/jobs?${p.toString()}`); }}
                className="mt-7 grid gap-2 rounded-2xl border border-ink-100 bg-white p-2 shadow-card sm:grid-cols-[1.4fr_1fr_auto]"
              >
                <label className="flex items-center gap-2 rounded-xl px-3 focus-within:bg-ink-50">
                  <Icon.Search className="text-ink-400" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Job title, skill or company" className="w-full bg-transparent py-3 text-sm focus:outline-none" />
                </label>
                <label className="flex items-center gap-2 rounded-xl px-3 focus-within:bg-ink-50 sm:border-l sm:border-ink-100">
                  <Icon.MapPin className="text-ink-400" />
                  <input value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Location (eg. Pune)" className="w-full bg-transparent py-3 text-sm focus:outline-none" />
                </label>
                <Button type="submit" size="lg" rightIcon={<Icon.ArrowRight size={16} />}>Search</Button>
              </form>

              <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-ink-500">
                <span>Popular:</span>
                {["Sales", "Telecaller", "Delivery", "Front Office", "Data Entry"].map((s) => (
                  <Link key={s} href={`/jobs?q=${encodeURIComponent(s)}`} className="chip">{s}</Link>
                ))}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-600">
                <div className="flex items-center gap-2"><Icon.ShieldCheck className="text-success-600" /> Verified employers</div>
                <div className="flex items-center gap-2"><Icon.Globe className="text-brand-700" /> EN + हिं</div>
                <div className="flex items-center gap-2"><Icon.Phone className="text-accent" /> WhatsApp alerts</div>
              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-0 -z-10 rounded-3xl bg-brand-gradient opacity-20 blur-3xl" />
              <div className="rounded-3xl border border-ink-100 bg-white p-5 shadow-card md:p-7">
                <div className="flex items-center justify-between">
                  <div className="strip-title">Today's matches</div>
                  <Badge tone="success">Live</Badge>
                </div>
                <div className="mt-4 space-y-3">
                  {(isLoading ? Array.from({ length: 3 }) : (data?.jobs ?? []).slice(0, 3)).map((j: any, i: number) => (
                    j ? (
                      <Link href={`/jobs/${j.id}`} key={j.id} className="flex items-start justify-between gap-3 rounded-2xl border border-ink-100 bg-white p-4 transition hover:border-brand-200 hover:shadow-soft">
                        <div className="flex items-start gap-3">
                          <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon.Briefcase size={18} /></div>
                          <div>
                            <div className="font-semibold text-ink-900">{j.job_title}</div>
                            <div className="text-xs text-ink-500">{j.location ?? "Remote"} · {(j.job_type ?? "full_time").replace("_", " ")}</div>
                          </div>
                        </div>
                        <Badge tone="brand">{75 + ((j.id ?? 0) % 20)}% match</Badge>
                      </Link>
                    ) : (
                      <div key={i} className="flex items-center gap-3 rounded-2xl border border-ink-100 p-4">
                        <Skeleton className="h-10 w-10 rounded-xl" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-3 w-2/3" />
                          <Skeleton className="h-3 w-1/3" />
                        </div>
                      </div>
                    )
                  ))}
                </div>
                <Link href="/jobs" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 transition-all hover:gap-2">
                  Browse all jobs <Icon.ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* TRUST STATS */}
      <section className="border-y border-ink-100 bg-white">
        <Container>
          <div className="grid grid-cols-2 gap-4 py-8 md:grid-cols-4 md:py-10">
            {[
              { v: "10L+", l: "Active candidates" },
              { v: "50k+", l: "Verified employers" },
              { v: "1.2L+", l: "Jobs posted" },
              { v: "₹0", l: "Always for candidates" },
            ].map((s) => (
              <div key={s.l} className="flex flex-col items-center text-center">
                <div className="font-display text-2xl font-bold text-ink-900 md:text-4xl">{s.v}</div>
                <div className="mt-1 text-xs text-ink-500 md:text-sm">{s.l}</div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* CATEGORIES */}
      <Section
        eyebrow="Browse by category"
        title="Explore jobs across India"
        description="From cities to small towns — find roles that match your skills and salary expectations."
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={`/jobs?q=${encodeURIComponent(c.name)}`} className="card-hover group flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 transition group-hover:bg-brand group-hover:text-white">
                {c.icon}
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-ink-900">{c.name}</div>
                <div className="text-xs text-ink-500">{c.count.toLocaleString("en-IN")} jobs</div>
              </div>
            </Link>
          ))}
        </div>
      </Section>

      {/* FEATURED JOBS */}
      <Section
        className="!pt-0"
        eyebrow="Hand-picked"
        title="Featured jobs"
        action={<Button href="/jobs" variant="outline" rightIcon={<Icon.ArrowRight size={14} />}>View all</Button>}
      >
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(isLoading ? Array.from({ length: 6 }) : (data?.jobs ?? [])).slice(0, 6).map((j: any, i: number) =>
            j ? <JobCard key={j.id} job={{ ...j, is_featured: i % 3 === 0, match_score: 70 + ((j.id ?? 0) % 25) }} />
              : <div key={i} className="card space-y-3"><Skeleton className="h-12 w-12 rounded-xl"/><Skeleton className="h-4 w-2/3"/><Skeleton className="h-3 w-1/2"/><Skeleton className="h-8 w-full"/></div>
          )}
        </div>
      </Section>

      {/* HOW IT WORKS */}
      <Section
        className="!pt-0"
        eyebrow="How it works"
        title="Get hired in three steps"
        description="No paperwork. No long forms. Just smart matches."
      >
        <div className="grid gap-5 md:grid-cols-3">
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

      {/* DUAL CTA */}
      <Section className="!pt-0">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="relative overflow-hidden rounded-3xl bg-brand p-8 text-white md:p-10">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
            <Badge tone="accent">For candidates</Badge>
            <h3 className="mt-3 font-display text-2xl font-bold md:text-3xl">Free forever for job seekers</h3>
            <p className="mt-2 text-white/80">Build a profile, generate an ATS resume, and start applying in minutes.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button href="/register" variant="accent">Create profile</Button>
              <Button href="/services" variant="outline" className="!border-white/30 !bg-white/10 !text-white hover:!bg-white/20">See premium tools</Button>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-ink-100 bg-white p-8 md:p-10">
            <Badge tone="brand">For employers</Badge>
            <h3 className="mt-3 font-display text-2xl font-bold md:text-3xl">Hire 3× faster with AI matching</h3>
            <p className="mt-2 text-ink-600">Post a job in under 60 seconds. Get ranked candidates with a Match Score, not endless lists.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button href="/employers" variant="primary">Post a job</Button>
              <Button href="/employers#pricing" variant="outline">See pricing</Button>
            </div>
          </div>
        </div>
      </Section>

      {/* TESTIMONIALS */}
      <Section className="!pt-0" eyebrow="Loved across India" title="From the people we've helped">
        <div className="grid gap-4 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <div key={t.name} className="card-hover flex h-full flex-col">
              <div className="flex items-center gap-1 text-accent">
                {Array.from({ length: 5 }).map((_, i) => <Icon.Star key={i} size={16} className="fill-current" />)}
              </div>
              <p className="mt-3 text-sm text-ink-700">"{t.q}"</p>
              <div className="mt-5 flex items-center gap-3 border-t border-ink-100 pt-4">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 font-semibold text-brand-700">{t.name[0]}</div>
                <div>
                  <div className="text-sm font-semibold text-ink-900">{t.name}</div>
                  <div className="text-xs text-ink-500">{t.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
