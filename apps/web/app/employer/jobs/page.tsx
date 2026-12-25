// Screen 19 — Job Management
"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { usePaymentFlow } from "@/hooks/usePaymentFlow";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { ShareJob } from "./ShareJob";

type Job = {
  id: number;
  job_title?: string;
  status?: string;
  rejection_reason?: string;
  featured_status?: boolean;
  application_count?: number;
  candidate_view_count?: number;
  created_at?: string;
  hidden_by_plan?: boolean;
  job_type?: string;
  walkin_end_date?: string;
};

function statusTone(s?: string) {
  if (s === "active") return "success" as const;
  if (s === "pending_approval") return "warning" as const;
  if (s === "closed" || s === "rejected") return "danger" as const;
  return "muted" as const;
}

export default function EmpJobs() {
  const params = useSearchParams();
  const justPosted = params.get("posted") === "1";
  const justUpdated = params.get("updated") === "1";
  const { pay, qrModal } = usePaymentFlow();
  const { data, isLoading, refetch } = useQuery({ queryKey: ["emp-jobs"], queryFn: () => api("/api/employer/jobs") });
  // Featured-job plan (homepage) for the "Feature" action — amount comes from the plan, never the client.
  const plansQ = useQuery({ queryKey: ["emp-plans-featured"], queryFn: () => api("/api/plans?plan_type=employer") });
  const featuredPlan = (plansQ.data?.plans ?? []).find((p: any) => p.payment_type === "featured_job");

  const close = useMutation({
    mutationFn: (id: number) => api(`/api/employer/jobs/${id}/close`, { method: "PUT" }),
    onSuccess: () => refetch(),
  });

  const jobs: Job[] = data?.jobs ?? [];
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

  function feature(jobId: number) {
    if (!featuredPlan) return;
    pay({ plan_id: featuredPlan.id, payment_type: "featured_job", meta: { job_id: jobId } }, {
      onSuccess: () => refetch(),
    });
  }

  return (
    <div className="space-y-4">
      {justPosted && (
        <div className="flex items-start gap-3 rounded-2xl border border-success-200 bg-success-50 p-4">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-success-100 text-success-700"><Icon.Check size={16} /></span>
          <div>
            <div className="font-semibold text-ink-900">Job submitted for review</div>
            <div className="text-sm text-ink-600">It goes live once our team approves it — usually within an hour. You&apos;ll start receiving applicants right after.</div>
          </div>
        </div>
      )}
      {justUpdated && (
        <div className="flex items-start gap-3 rounded-2xl border border-success-200 bg-success-50 p-4">
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-success-100 text-success-700"><Icon.Check size={16} /></span>
          <div>
            <div className="font-semibold text-ink-900">Job updated</div>
            <div className="text-sm text-ink-600">Check the current review status below.</div>
          </div>
        </div>
      )}
    <Card>
      <CardHeader
        title="Your jobs"
        description={isLoading ? "Loading…" : `${jobs.length} job${jobs.length === 1 ? "" : "s"} posted`}
        action={<Button href="/employer/post-job" size="sm" leftIcon={<Icon.Plus size={14} />}>Post a job</Button>}
      />

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={<Icon.Briefcase />}
          title="No jobs yet"
          description="Post your first job to start receiving applications. Pick a plan when you post."
          action={<Button href="/employer/post-job" size="sm">Post a job</Button>}
        />
      ) : (
        <div className="grid gap-3">
          {jobs.map((j) => (
            <div key={j.id} className="card-hover flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <Link href={`/employer/applications?job_id=${j.id}`} className="font-semibold text-ink-900 hover:text-brand-700">
                  {j.job_title}
                </Link>
                {j.rejection_reason && <p className="text-sm text-ink-700">Reason for rejection: {j.rejection_reason}</p>}
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-500">
                  <Badge tone={statusTone(j.status)}>{j.rejection_reason ? "Rejected" : j.status ?? "—"}</Badge>
                  {j.featured_status && <Badge tone="accent" icon={<Icon.Sparkles size={12} />}>Featured</Badge>}
                  {typeof j.application_count === "number" && <span>{j.application_count} applicant{j.application_count === 1 ? "" : "s"}</span>}
                  {typeof j.candidate_view_count === "number" && <span>{j.candidate_view_count} signed-in candidate view{j.candidate_view_count === 1 ? "" : "s"}</span>}
                  {j.created_at && <span>· Posted {new Date(j.created_at).toLocaleDateString()}</span>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {j.status === "active" && j.hidden_by_plan === false && (j.job_type !== "walk_in" || !j.walkin_end_date || j.walkin_end_date >= today) && (
                  <ShareJob id={j.id} title={j.job_title || "this job"} />
                )}
                <Button href={`/employer/applications?job_id=${j.id}`} size="sm" variant="outline">View applicants</Button>
                {(j.rejection_reason || (j.status !== "closed" && j.status !== "rejected")) && (
                  <Button href={`/employer/jobs/${j.id}/edit`} size="sm" variant="outline" leftIcon={<Icon.Edit size={14} />}>{j.rejection_reason ? "Edit and resubmit" : "Edit"}</Button>
                )}
                {j.status !== "closed" && (
                  <Button
                    size="sm"
                    variant="outline"
                    loading={close.isPending && close.variables === j.id}
                    onClick={() => { if (confirm(`Close "${j.job_title}"? It will stop accepting applications.`)) close.mutate(j.id); }}
                  >
                    Close
                  </Button>
                )}
                {!j.featured_status && j.status === "active" && featuredPlan && (
                  <Button size="sm" onClick={() => feature(j.id)} leftIcon={<Icon.Sparkles size={14} />}>
                    Feature
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
    {qrModal}
    </div>
  );
}
