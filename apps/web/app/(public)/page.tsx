// Screen 1 — Homepage
"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Container, Section, Skeleton } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { JobCard } from "@/components/ui/JobCard";
import { HomeSplash } from "@/components/HomeSplash";
import { motion, Stagger, StaggerItem, CountUp } from "@/components/motion";

// Color key → Tailwind bg/text classes (must be static for Tailwind to include them)
const SECTOR_COLORS: Record<string, { bg: string; text: string; hover: string }> = {
  blue:    { bg: "bg-blue-50",    text: "text-blue-700",    hover: "group-hover:bg-blue-600" },
  orange:  { bg: "bg-orange-50",  text: "text-orange-600",  hover: "group-hover:bg-orange-500" },
  purple:  { bg: "bg-purple-50",  text: "text-purple-700",  hover: "group-hover:bg-purple-600" },
  yellow:  { bg: "bg-yellow-50",  text: "text-yellow-700",  hover: "group-hover:bg-yellow-500" },
  red:     { bg: "bg-red-50",     text: "text-red-600",     hover: "group-hover:bg-red-500" },
  pink:    { bg: "bg-pink-50",    text: "text-pink-600",    hover: "group-hover:bg-pink-500" },
  green:   { bg: "bg-green-50",   text: "text-green-700",   hover: "group-hover:bg-green-600" },
  indigo:  { bg: "bg-indigo-50",  text: "text-indigo-700",  hover: "group-hover:bg-indigo-600" },
  teal:    { bg: "bg-teal-50",    text: "text-teal-700",    hover: "group-hover:bg-teal-600" },
  stone:   { bg: "bg-stone-100",  text: "text-stone-700",   hover: "group-hover:bg-stone-600" },
  amber:   { bg: "bg-amber-50",   text: "text-amber-700",   hover: "group-hover:bg-amber-500" },
  violet:  { bg: "bg-violet-50",  text: "text-violet-700",  hover: "group-hover:bg-violet-600" },
  slate:   { bg: "bg-slate-100",  text: "text-slate-700",   hover: "group-hover:bg-slate-600" },
  rose:    { bg: "bg-rose-50",    text: "text-rose-500",    hover: "group-hover:bg-rose-400" },
  sky:     { bg: "bg-sky-50",     text: "text-sky-700",     hover: "group-hover:bg-sky-500" },
  lime:    { bg: "bg-lime-50",    text: "text-lime-700",    hover: "group-hover:bg-lime-600" },
  fuchsia: { bg: "bg-fuchsia-50", text: "text-fuchsia-700", hover: "group-hover:bg-fuchsia-500" },
  cyan:    { bg: "bg-cyan-50",    text: "text-cyan-700",    hover: "group-hover:bg-cyan-600" },
  gray:    { bg: "bg-gray-100",   text: "text-gray-700",    hover: "group-hover:bg-gray-700" },
};

const STEPS = [
  { title: "Create your profile", body: "Add your skills, experience and a phone number — that's all to get started." },
  { title: "Get AI-matched jobs", body: "Our engine ranks jobs by your skills, experience, salary and location." },
  { title: "Apply in one tap", body: "Track every application — Applied, Viewed, Shortlisted, Hired — in one place." },
];

const TESTIMONIALS = [
  { name: "Anjali R.", role: "Sales Executive · Pune", q: "I got 3 interviews in a week. The Hindi UI made it easy for my parents to help me." },
  { name: "Karan S.", role: "Delivery Lead · Indore", q: "Loved the WhatsApp alerts. I never missed an update from a recruiter." },
  { name: "Prerna T.", role: "Customer Support · Delhi", q: "The free resume analyzer told me exactly what to fix. Got hired the next month." },
];

const STATS = [
  { target: 10, suffix: "L+", label: "Active candidates" },
  { target: 50, suffix: "k+", label: "Verified employers" },
  { target: 1.2, decimals: 1, suffix: "L+", label: "Jobs posted" },
  { target: 0, prefix: "₹", label: "Always for candidates" },
];

export default function HomePage() {
  const { data, isLoading } = useQuery({ queryKey: ["home-jobs"], queryFn: () => api("/api/jobs?limit=6") });
  const { data: sectorsData } = useQuery({ queryKey: ["sectors"], queryFn: () => api("/api/jobs/sectors") });
  const sectors: any[] = sectorsData?.sectors ?? [];
  const [showAllSectors, setShowAllSectors] = useState(false);
  const visibleSectors = showAllSectors ? sectors : sectors.slice(0, 8);

  return (
    <>
      <HomeSplash />

      {/* HERO */}
      <section className="relative overflow-hidden bg-hero-base">
        <div className="absolute inset-0 bg-hero-glow" />
        <div className="absolute inset-x-0 -bottom-24 h-48 bg-grid-faint bg-[size:32px_32px] opacity-50" />
        <Container className="relative pt-12 pb-16 md:pt-20 md:pb-24">
          <div className="mx-auto max-w-3xl text-center">

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <Badge tone="brand" icon={<Icon.Sparkles size={12} />}>AI-powered hiring for India</Badge>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
              className="mt-4 font-display text-4xl font-bold leading-[1.1] text-ink-900 md:text-6xl text-balance"
            >
              Find <span className="text-gradient-brand">the right job</span>, faster.
            </motion.h1>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.22 }}
              className="mt-10 grid gap-4 text-left sm:grid-cols-2"
            >
              <div className="card-hover flex h-full flex-col">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
                  <Icon.Search />
                </div>
                <h3 className="mt-4 font-display text-xl font-bold text-ink-900">Search for Job</h3>
                <p className="mt-2 flex-1 text-sm text-ink-600">Register Now and Find your Dream Job</p>
                <Button href="/register?role=candidate" className="mt-5 w-full" rightIcon={<Icon.ArrowRight size={16} />}>Register Now</Button>
              </div>

              <div className="card-hover flex h-full flex-col">
                <div className="grid h-12 w-12 place-items-center rounded-2xl bg-accent/10 text-accent">
                  <Icon.Users />
                </div>
                <h3 className="mt-4 font-display text-xl font-bold text-ink-900">Search for Candidate</h3>
                <p className="mt-2 flex-1 text-sm text-ink-600">Register Now and Find your Employee</p>
                <Button href="/register?role=employer" variant="accent" className="mt-5 w-full" rightIcon={<Icon.ArrowRight size={16} />}>Register Now</Button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.38 }}
              className="mt-10 flex flex-wrap items-center justify-center gap-2 text-sm text-ink-500"
            >
              <span>Popular:</span>
              {["Sales", "Telecaller", "Delivery", "Front Office", "Data Entry"].map((s) => (
                <Link key={s} href={`/jobs?q=${encodeURIComponent(s)}`} className="chip">{s}</Link>
              ))}
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.46 }}
              className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-ink-600"
            >
              <div className="flex items-center gap-2"><Icon.ShieldCheck className="text-success-600" /> Verified employers</div>
              <div className="flex items-center gap-2"><Icon.Globe className="text-brand-700" /> EN + हिं</div>
              <div className="flex items-center gap-2"><Icon.Phone className="text-accent" /> WhatsApp alerts</div>
            </motion.div>

          </div>
        </Container>
      </section>

      {/* CANDIDATE SAFETY TRUST BAR */}
      <section className="border-b border-ink-100 bg-success-50/60">
        <Container>
          <div className="flex flex-col items-center gap-3 py-3 text-sm md:flex-row md:justify-center md:gap-6">
            <span className="inline-flex items-center gap-2 font-semibold text-ink-800">
              <Icon.ShieldCheck size={16} className="text-success-600" /> Candidate Safety First
            </span>
            <span className="inline-flex items-center gap-2 text-ink-600"><Icon.Check size={14} className="text-success-600" /> No registration fee for jobs</span>
            <span className="inline-flex items-center gap-2 text-ink-600"><Icon.Check size={14} className="text-success-600" /> Verified employers only</span>
            <Link href="/safety" className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:text-brand-800">
              Report suspicious jobs <Icon.ArrowRight size={14} />
            </Link>
          </div>
        </Container>
      </section>

      {/* TRUST STATS — CountUp */}
      <section className="border-y border-ink-100 bg-white">
        <Container>
          <Stagger className="grid grid-cols-2 gap-4 py-8 md:grid-cols-4 md:py-10">
            {STATS.map((s) => (
              <StaggerItem key={s.label} className="flex flex-col items-center text-center">
                <div className="font-display text-2xl font-bold text-ink-900 md:text-4xl">
                  <CountUp to={s.target} decimals={s.decimals} prefix={s.prefix} suffix={s.suffix} />
                </div>
                <div className="mt-1 text-xs text-ink-500 md:text-sm">{s.label}</div>
              </StaggerItem>
            ))}
          </Stagger>
        </Container>
      </section>

      {/* SECTORS */}
      <Section
        eyebrow="Browse by sector"
        title="Explore 20 job sectors"
        description="Tap any sector to see all open roles — from IT to agriculture, BPO to construction."
      >
        <Stagger className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {(sectors.length === 0 ? Array.from({ length: 8 }) : visibleSectors).map((s: any, i: number) => {
            if (!s) return (
              <StaggerItem key={i}>
                <div className="card-hover flex items-center gap-3">
                  <Skeleton className="h-11 w-11 rounded-xl shrink-0" />
                  <div className="flex-1 space-y-1.5"><Skeleton className="h-3.5 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>
                </div>
              </StaggerItem>
            );
            const colors = SECTOR_COLORS[s.color_key] ?? SECTOR_COLORS.blue;
            return (
              <StaggerItem key={s.slug}>
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.98 }} transition={{ type: "spring", stiffness: 420, damping: 22 }}>
                  <Link href={`/jobs?sector=${s.slug}`} className="card-hover group flex items-center gap-3">
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-xl transition ${colors.bg} ${colors.text} ${colors.hover} group-hover:text-white`}>
                      {s.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-ink-900">{s.name_en}</div>
                      <div className="text-xs text-ink-500">
                        {s.job_count > 0 ? `${s.job_count.toLocaleString("en-IN")} jobs` : "Browse jobs"}
                      </div>
                    </div>
                  </Link>
                </motion.div>
              </StaggerItem>
            );
          })}
        </Stagger>
        {sectors.length > 8 && (
          <div className="mt-4 text-center">
            <button
              onClick={() => setShowAllSectors(!showAllSectors)}
              className="chip text-sm font-medium"
            >
              {showAllSectors ? "Show less ↑" : `Show all ${sectors.length} sectors ↓`}
            </button>
          </div>
        )}
      </Section>

      {/* FEATURED JOBS */}
      <Section
        className="!pt-0"
        eyebrow="Hand-picked"
        title="Featured jobs"
        action={<Button href="/jobs" variant="outline" rightIcon={<Icon.ArrowRight size={14} />}>View all</Button>}
      >
        <Stagger className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(isLoading ? Array.from({ length: 6 }) : (data?.jobs ?? [])).slice(0, 6).map((j: any, i: number) =>
            j ? (
              <StaggerItem key={j.id}>
                <JobCard job={{ ...j, is_featured: i % 3 === 0, match_score: 70 + ((j.id ?? 0) % 25) }} />
              </StaggerItem>
            ) : (
              <StaggerItem key={i}>
                <div className="card space-y-3">
                  <Skeleton className="h-12 w-12 rounded-xl"/>
                  <Skeleton className="h-4 w-2/3"/>
                  <Skeleton className="h-3 w-1/2"/>
                  <Skeleton className="h-8 w-full"/>
                </div>
              </StaggerItem>
            )
          )}
        </Stagger>
      </Section>

      {/* HOW IT WORKS */}
      <Section
        className="!pt-0"
        eyebrow="How it works"
        title="Get hired in three steps"
        description="No paperwork. No long forms. Just smart matches."
      >
        <Stagger className="grid gap-5 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <StaggerItem key={s.title}>
              <motion.div
                className="card relative h-full"
                whileHover={{ y: -3, boxShadow: "0 8px 24px -4px rgba(31,67,240,0.12)" }}
                transition={{ type: "spring", stiffness: 380, damping: 22 }}
              >
                <div className="absolute -top-3 -left-2 grid h-8 w-8 place-items-center rounded-xl bg-brand text-white shadow-pop font-display text-sm font-bold">{i + 1}</div>
                <h3 className="mt-2">{s.title}</h3>
                <p className="mt-2 text-sm text-ink-600">{s.body}</p>
              </motion.div>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>

      {/* DUAL CTA */}
      <Section className="!pt-0">
        <Stagger className="grid gap-4 md:grid-cols-2">
          <StaggerItem>
            <motion.div
              className="relative overflow-hidden rounded-3xl bg-brand p-8 text-white md:p-10"
              whileHover={{ scale: 1.01 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
            >
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10 blur-2xl" />
              <Badge tone="accent">For candidates</Badge>
              <h3 className="mt-3 font-display text-2xl font-bold md:text-3xl">Free forever for job seekers</h3>
              <p className="mt-2 text-white/80">Build a profile, generate an ATS resume, and start applying in minutes.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button href="/register" variant="accent">Create profile</Button>
              </div>
            </motion.div>
          </StaggerItem>

          <StaggerItem>
            <motion.div
              className="relative overflow-hidden rounded-3xl border border-ink-100 bg-white p-8 md:p-10"
              whileHover={{ scale: 1.01 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
            >
              <Badge tone="brand">For employers</Badge>
              <h3 className="mt-3 font-display text-2xl font-bold md:text-3xl">Hire 3× faster with AI matching</h3>
              <p className="mt-2 text-ink-600">Post a job in under 60 seconds. Get ranked candidates with a Match Score, not endless lists.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button href="/employers" variant="primary">Post a job</Button>
              </div>
            </motion.div>
          </StaggerItem>
        </Stagger>
      </Section>

      {/* TESTIMONIALS */}
      <Section className="!pt-0" eyebrow="Loved across India" title="From the people we've helped">
        <Stagger className="grid gap-4 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <StaggerItem key={t.name}>
              <motion.div
                className="card-hover flex h-full flex-col"
                whileHover={{ y: -4 }}
                transition={{ type: "spring", stiffness: 380, damping: 24 }}
              >
                <div className="flex items-center gap-1 text-accent">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <motion.span
                      key={i}
                      initial={{ opacity: 0, scale: 0.5 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      viewport={{ once: true }}
                      transition={{ delay: i * 0.06, type: "spring", stiffness: 500, damping: 20 }}
                    >
                      <Icon.Star size={16} className="fill-current" />
                    </motion.span>
                  ))}
                </div>
                <p className="mt-3 text-sm text-ink-700">"{t.q}"</p>
                <div className="mt-5 flex items-center gap-3 border-t border-ink-100 pt-4">
                  <div className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 font-semibold text-brand-700">{t.name[0]}</div>
                  <div>
                    <div className="text-sm font-semibold text-ink-900">{t.name}</div>
                    <div className="text-xs text-ink-500">{t.role}</div>
                  </div>
                </div>
              </motion.div>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
    </>
  );
}
