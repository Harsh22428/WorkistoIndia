// Screen 16 — Employer Dashboard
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

export default function EmpHome() {
  const { data: emp } = useQuery({ queryKey: ["emp-profile"], queryFn: () => api("/api/employer/profile") });
  const { data: jobs } = useQuery({ queryKey: ["emp-jobs"], queryFn: () => api("/api/employer/jobs") });
  const { data: ent } = useQuery({ queryKey: ["emp-entitlements"], queryFn: () => api("/api/employer/entitlements") });
  const all = jobs?.jobs ?? [];
  const active = all.filter((j: any) => j.status === "active").length;
  const downloads = ent?.downloads_remaining ?? 0;
  const ver = emp?.employer?.verification_status ?? "pending";

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-ink-100 bg-white p-5 md:p-7">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-700"><Icon.Building /></div>
          <div>
            <div className="font-display text-xl font-bold text-ink-900 md:text-2xl">{emp?.employer?.company_name ?? "Your company"}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-ink-500">
              {ver === "verified" ? <Badge tone="success" icon={<Icon.ShieldCheck size={12} />}>Verified</Badge> : <Badge tone="warning">Pending verification</Badge>}
              {emp?.employer?.industry && <span>· {emp.employer.industry}</span>}
              {emp?.employer?.location && <span>· {emp.employer.location}</span>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button href="/employer/post-job" leftIcon={<Icon.Plus size={16} />}>Post a job</Button>
          <Button href="/employer/credits" variant="outline" leftIcon={<Icon.Wallet size={16} />}>Plans &amp; referrals</Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Active jobs" value={active} icon={<Icon.Briefcase size={16} />} tone="brand" hint="Live and accepting applications" />
        <Stat label="Database downloads left" value={downloads} icon={<Icon.Phone size={16} />} tone="accent" hint={downloads === 0 ? "Buy a plan to unlock contacts" : "Unlocks number + CV"} />
        <Stat label="Total jobs" value={all.length} icon={<Icon.Document size={16} />} tone="success" hint="All time" />
        <Stat label="Verification" value={ver === "verified" ? "Verified" : "Pending"} icon={<Icon.ShieldCheck size={16} />} tone={ver === "verified" ? "success" : "warning"} hint={ver === "verified" ? "Badge active" : "Admin reviewing"} />
      </div>

      {/* Two-up */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Your active jobs" description="Closing soon and high-applicant roles first" action={<Button href="/employer/jobs" variant="ghost" size="sm" rightIcon={<Icon.ArrowRight size={14} />}>Manage</Button>} />
          {all.length === 0 ? (
            <EmptyState icon={<Icon.Briefcase />} title="No jobs yet" description="Post your first job — new employers get a free trial post." action={<Button href="/employer/post-job" size="sm" leftIcon={<Icon.Plus size={14} />}>Post a job</Button>} />
          ) : (
            <div className="divide-y divide-ink-100">
              {all.slice(0, 5).map((j: any) => (
                <div key={j.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon.Briefcase size={16} /></div>
                    <div className="min-w-0">
                      <Link href={`/employer/applications?job_id=${j.id}`} className="block truncate text-sm font-semibold text-ink-900 hover:text-brand-700">{j.job_title}</Link>
                      <div className="truncate text-xs text-ink-500">{j.location ?? "—"} · {(j.job_type ?? "").replace("_", " ")}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {j.status === "active" ? <Badge tone="success">Active</Badge> : j.status === "pending" ? <Badge tone="warning">Pending</Badge> : <Badge tone="muted">{j.status}</Badge>}
                    <Badge tone="muted">{j.applicant_count ?? 0} applicants</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Quick actions" />
          <div className="grid gap-2">
            <Link href="/employer/post-job" className="flex items-center gap-3 rounded-2xl border border-ink-100 p-3 text-sm transition hover:border-brand-200 hover:bg-brand-50">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon.Plus size={16} /></span>
              <div><div className="font-semibold">Post a new job</div><div className="text-xs text-ink-500">Uses 1 job post</div></div>
            </Link>
            <Link href="/employer/recommended" className="flex items-center gap-3 rounded-2xl border border-ink-100 p-3 text-sm transition hover:border-brand-200 hover:bg-brand-50">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-50 text-accent-700"><Icon.Sparkles size={16} /></span>
              <div><div className="font-semibold">View AI shortlist</div><div className="text-xs text-ink-500">Top candidates ranked</div></div>
            </Link>
            <Link href="/employer/interviews" className="flex items-center gap-3 rounded-2xl border border-ink-100 p-3 text-sm transition hover:border-brand-200 hover:bg-brand-50">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-success-50 text-success-700"><Icon.Calendar size={16} /></span>
              <div><div className="font-semibold">Schedule interview</div><div className="text-xs text-ink-500">Online or offline</div></div>
            </Link>
            <Link href="/employer/credits" className="flex items-center gap-3 rounded-2xl border border-ink-100 p-3 text-sm transition hover:border-brand-200 hover:bg-brand-50">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-warning-50 text-warning-600"><Icon.Wallet size={16} /></span>
              <div><div className="font-semibold">Plans &amp; referrals</div><div className="text-xs text-ink-500">Upgrade or redeem referrals</div></div>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
