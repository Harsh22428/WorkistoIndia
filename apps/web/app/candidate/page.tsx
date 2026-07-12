// Screen 6 — Candidate Dashboard Home
"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Stat } from "@/components/ui/Stat";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/Section";

export default function CandidateHome() {
  const { data: profile } = useQuery({ queryKey: ["candidate-profile"], queryFn: () => api("/api/candidate/profile") });
  const { data: recs } = useQuery({ queryKey: ["candidate-recs"], queryFn: () => api("/api/candidate/recommended-jobs") });
  const { data: apps } = useQuery({ queryKey: ["candidate-apps"], queryFn: () => api("/api/candidate/applications") });
  const { data: views } = useQuery({ queryKey: ["candidate-views"], queryFn: () => api("/api/candidate/profile-views") });

  const score = profile?.profile?.profile_score ?? 0;
  const boost = profile?.profile?.boost_status;
  const appsList = apps?.applications ?? [];
  const recsList = recs?.results ?? [];
  const stepsDone = profile?.profile?.onboarding_step ?? 0;
  const TOTAL_STEPS = 5;
  const nextStep = Math.min(stepsDone + 1, TOTAL_STEPS);

  const quickActions = [
    { href: "/candidate/profile", label: "Complete profile", icon: <Icon.Users size={16} /> },
    { href: "/candidate/resume", label: "Build resume", icon: <Icon.Document size={16} /> },
    { href: "/candidate/analyzer", label: "Run analyzer", icon: <Icon.TrendingUp size={16} /> },
    { href: "/candidate/recommended", label: "View matches", icon: <Icon.Briefcase size={16} /> },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-brand-gradient p-6 text-white md:p-8">
        <div className="grid gap-6 md:grid-cols-[1.4fr_0.9fr] md:items-center">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">Candidate hub</div>
            <h2 className="mt-2 font-display text-2xl font-bold md:text-4xl">Keep your job search and profile work in one place</h2>
            <p className="mt-3 max-w-2xl text-white/80">Use the dashboard to finish your profile, improve your resume, monitor applications, and see where recruiters are noticing you.</p>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-white/70">Profile score</span>
              <span className="font-display text-2xl font-bold">{score}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white" style={{ width: `${score}%` }} />
            </div>
            <div className="mt-3 text-sm text-white/75">{stepsDone} of {TOTAL_STEPS} onboarding steps complete</div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {quickActions.map((action) => (
          <Button key={action.href} href={action.href} variant="outline" className="justify-start" rightIcon={action.icon}>
            {action.label}
          </Button>
        ))}
      </div>

      {stepsDone < TOTAL_STEPS && (
        <Card>
          <div className="flex flex-wrap items-center gap-4">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700"><Icon.Users /></div>
            <div className="min-w-0 flex-1">
              <div className="font-display text-base font-semibold text-ink-900">Complete your profile</div>
              <div className="text-sm text-ink-600">{stepsDone} of {TOTAL_STEPS} sections done. Finish it to get better job matches.</div>
              <div className="mt-2 h-2 w-full max-w-xs overflow-hidden rounded-full bg-ink-100">
                <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${(stepsDone / TOTAL_STEPS) * 100}%` }} />
              </div>
            </div>
            <Button href={`/candidate/profile?step=${nextStep}`} rightIcon={<Icon.ArrowRight size={14} />}>
              {stepsDone === 0 ? "Start now" : "Continue"}
            </Button>
          </div>
        </Card>
      )}

      {/* Welcome strip */}
      <div className="relative overflow-hidden rounded-3xl bg-brand-gradient p-6 text-white md:p-8">
        <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/15 blur-2xl" />
        <div className="relative grid gap-6 md:grid-cols-[1.6fr_1fr] md:items-center">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">Welcome back</div>
            <h2 className="mt-1 font-display text-2xl font-bold md:text-3xl">{profile?.user?.name ?? "Candidate"}</h2>
            <p className="mt-2 max-w-md text-white/80">Your profile is {score}% complete. Top up to unlock more high-quality matches.</p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-sm font-medium backdrop-blur">
              <Icon.Eye size={15} />
              <span>{views?.total ?? 0} {(views?.total ?? 0) === 1 ? "person has" : "people have"} viewed your profile</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button href="/candidate/profile" variant="accent">Complete profile</Button>
              <Button href="/candidate/recommended" variant="outline" className="!border-white/30 !bg-white/10 !text-white hover:!bg-white/20">See recommendations</Button>
            </div>
          </div>
          <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur md:p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-white/70">Profile strength</span>
              <span className="font-display text-2xl font-bold">{score}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white" style={{ width: `${score}%` }} />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-2xs">
              {[
                { l: "Resume", ok: !!profile?.profile?.resume_id },
                { l: "Skills", ok: (profile?.profile?.skills?.length ?? 0) > 0 },
                { l: "Salary", ok: !!profile?.profile?.expected_salary },
              ].map((i) => (
                <div key={i.l} className={`rounded-lg p-2 ${i.ok ? "bg-success-500/20 text-success-100" : "bg-white/10 text-white/70"}`}>
                  {i.ok ? "✓ " : "○ "}{i.l}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* KPI grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Applications" value={appsList.length} icon={<Icon.Calendar size={16} />} tone="brand" hint="Last 30 days" />
        <Stat label="AI Matches" value={recsList.length} icon={<Icon.Sparkles size={16} />} tone="accent" hint="Refreshed hourly" />
        <Stat label="Profile views" value={views?.total ?? 0} icon={<Icon.Eye size={16} />} tone="success" hint="By recruiters" />
        <Stat label="Boost" value={boost ?? "Inactive"} icon={<Icon.Rocket size={16} />} tone="warning" hint={boost ? "Ends in 6 days" : "Not active"} />
      </div>

      {/* Boost upsell */}
      {!boost && (views?.total ?? 0) >= 5 && (
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-accent-100 bg-accent-50 p-4 md:p-5">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-accent text-white"><Icon.Rocket /></div>
          <div className="min-w-0 flex-1">
            <div className="font-display text-base font-semibold text-ink-900">Your profile is getting noticed!</div>
            <div className="text-sm text-ink-600">Boost it to surface above other candidates and get noticed by 10× more recruiters.</div>
          </div>
          <Button href="/candidate/booster" variant="accent">Boost now</Button>
        </div>
      )}

      {/* Two-up: recs + applications */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Recent recommendations" description="Top jobs we've matched for you" action={<Button href="/candidate/recommended" variant="ghost" size="sm" rightIcon={<Icon.ArrowRight size={14} />}>See all</Button>} />
          {recsList.length === 0 ? (
            <EmptyState icon={<Icon.Sparkles />} title="No matches yet" description="Complete your profile and we'll generate recommendations." action={<Button href="/candidate/profile" size="sm">Complete profile</Button>} />
          ) : (
            <ul className="divide-y divide-ink-100">
              {recsList.slice(0, 5).map((r: any) => (
                <li key={r.job.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon.Briefcase size={16} /></div>
                    <div className="min-w-0">
                      <Link href={`/jobs/${r.job.id}`} className="block truncate text-sm font-semibold text-ink-900 hover:text-brand-700">{r.job.job_title}</Link>
                      <div className="truncate text-xs text-ink-500">{r.job.location ?? "—"} · {(r.job.job_type ?? "").replace("_", " ")}</div>
                    </div>
                  </div>
                  <Badge tone="success">{r.match.total}% match</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Application status" description="Track where your applications stand" action={<Button href="/candidate/applications" variant="ghost" size="sm" rightIcon={<Icon.ArrowRight size={14} />}>See all</Button>} />
          {appsList.length === 0 ? (
            <EmptyState icon={<Icon.Document />} title="No applications yet" description="Apply to jobs to see them here." action={<Button href="/jobs" size="sm">Browse jobs</Button>} />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Applied", key: "applied", tone: "brand" as const },
                { label: "Viewed", key: "viewed", tone: "warning" as const },
                { label: "Shortlisted", key: "shortlisted", tone: "success" as const },
                { label: "Hired", key: "hired", tone: "accent" as const },
              ].map((s) => {
                const n = appsList.filter((a: any) => a.application_status === s.key).length;
                return (
                  <div key={s.key} className="rounded-2xl border border-ink-100 bg-ink-50 p-3 text-center">
                    <div className="font-display text-xl font-bold text-ink-900">{n}</div>
                    <div className="mt-1 text-2xs uppercase tracking-wide text-ink-500">{s.label}</div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Suggested next step" description="Keep the dashboard moving." />
          <p className="text-sm text-ink-600">{stepsDone < TOTAL_STEPS ? "Finish the remaining profile steps to unlock stronger recommendations." : "Your profile is ready. Keep applying and saving jobs that fit your target roles."}</p>
        </Card>
        <Card>
          <CardHeader title="Need help?" description="Reach support fast." />
          <div className="space-y-2 text-sm text-ink-600">
            <div>Candidate support and technical assistance live on the Help Center.</div>
            <Button href="/help-center" variant="outline" size="sm">Open Help Center</Button>
          </div>
        </Card>
        <Card>
          <CardHeader title="Profile views" description="Recruiter interest so far." />
          <div className="font-display text-2xl font-bold text-ink-900">{views?.total ?? 0}</div>
          <p className="mt-2 text-sm text-ink-600">Keep your profile updated so the views turn into callbacks.</p>
        </Card>
      </div>
    </div>
  );
}
