// Screen 11 — Applications Tracker
"use client";
import Link from "next/link";
import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";

const STATUS_TONE: Record<string, "brand" | "warning" | "success" | "danger" | "accent" | "muted"> = {
  applied: "brand",
  viewed: "warning",
  shortlisted: "success",
  rejected: "danger",
  hired: "accent",
};

const TABS: { v: string; l: string }[] = [
  { v: "all", l: "All" },
  { v: "applied", l: "Applied" },
  { v: "viewed", l: "Viewed" },
  { v: "shortlisted", l: "Shortlisted" },
  { v: "hired", l: "Hired" },
  { v: "rejected", l: "Rejected" },
];

export default function Applications() {
  const { data } = useQuery({ queryKey: ["apps"], queryFn: () => api("/api/candidate/applications") });
  const [tab, setTab] = useState("all");
  const apps = data?.applications ?? [];
  const filtered = useMemo(() => tab === "all" ? apps : apps.filter((a: any) => a.application_status === tab), [apps, tab]);
  const counts = useMemo(() => apps.reduce((m: Record<string, number>, a: any) => ((m[a.application_status] = (m[a.application_status] ?? 0) + 1), m), {}), [apps]);

  return (
    <Card>
      <CardHeader title="My applications" description={`${apps.length} application${apps.length === 1 ? "" : "s"} total`} />

      <div className="flex flex-wrap gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const n = t.v === "all" ? apps.length : counts[t.v] ?? 0;
          const active = tab === t.v;
          return (
            <button key={t.v} onClick={() => setTab(t.v)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${active ? "bg-brand text-white" : "bg-ink-100 text-ink-700 hover:bg-ink-200"}`}>
              {t.l}
              <span className={`rounded-full px-1.5 ${active ? "bg-white/20" : "bg-white"}`}>{n}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          className="mt-6"
          icon={<Icon.Document />}
          title={tab === "all" ? "No applications yet" : `No ${tab} applications`}
          description="Apply to jobs to see them here."
          action={<Button href="/jobs" size="sm">Browse jobs</Button>}
        />
      ) : (
        <>
          {/* Mobile cards */}
          <div className="mt-4 grid gap-3 lg:hidden">
            {filtered.map((a: any) => (
              <Link key={a.id} href={`/jobs/${a.job_id}`} className="card-hover flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-ink-900">{a.jobs?.job_title}</div>
                  <div className="text-xs text-ink-500">{a.jobs?.employers?.company_name ?? "—"}</div>
                  <div className="mt-1 text-2xs text-ink-400">Applied {new Date(a.applied_date).toLocaleDateString()}</div>
                </div>
                <Badge tone={STATUS_TONE[a.application_status] ?? "muted"}>{a.application_status}</Badge>
              </Link>
            ))}
          </div>

          {/* Desktop table */}
          <div className="mt-4 hidden overflow-x-auto lg:block">
            <table className="table-clean">
              <thead>
                <tr><th>Job</th><th>Company</th><th>Applied</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                {filtered.map((a: any) => (
                  <tr key={a.id}>
                    <td>
                      <Link href={`/jobs/${a.job_id}`} className="font-semibold text-ink-900 hover:text-brand-700">{a.jobs?.job_title}</Link>
                    </td>
                    <td className="text-ink-600">{a.jobs?.employers?.company_name ?? "—"}</td>
                    <td className="text-ink-500">{new Date(a.applied_date).toLocaleDateString()}</td>
                    <td><Badge tone={STATUS_TONE[a.application_status] ?? "muted"}>{a.application_status}</Badge></td>
                    <td className="text-right">
                      <Link href={`/jobs/${a.job_id}`} className="link text-sm">View job →</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
}
