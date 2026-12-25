// Screen 12 — Saved Jobs
"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";

type Saved = {
  job_id: number;
  jobs?: {
    job_title?: string;
    location?: string;
    salary_min?: number;
    salary_max?: number;
    status?: string;
    screening_questions?: unknown[];
    employers?: { company_name?: string };
  };
};

export default function Saved() {
  const router = useRouter();
  const { data, isLoading, refetch } = useQuery({ queryKey: ["saved"], queryFn: () => api("/api/candidate/saved-jobs") });
  const remove = useMutation({
    mutationFn: (id: number) => api(`/api/candidate/save-job/${id}`, { method: "DELETE" }),
    onSuccess: () => refetch(),
  });
  const apply = useMutation({
    mutationFn: (id: number) => api("/api/candidate/apply-job", { method: "POST", body: JSON.stringify({ job_id: id }) }),
    onSuccess: () => router.push("/candidate/applications"),
    onError: (error, id) => {
      if (error.message === "screening_changed" || error.message === "screening_required") router.push(`/jobs/${id}`);
    },
  });

  const saved: Saved[] = data?.saved ?? [];

  return (
    <Card>
      <CardHeader
        title="Saved jobs"
        description={isLoading ? "Loading…" : `${saved.length} job${saved.length === 1 ? "" : "s"} saved`}
        action={<Button href="/jobs" variant="outline" size="sm">Find more jobs</Button>}
      />

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : saved.length === 0 ? (
        <EmptyState
          icon={<Icon.Bookmark />}
          title="No saved jobs yet"
          description="Tap the bookmark on any job to keep it here for later."
          action={<Button href="/jobs" size="sm">Browse jobs</Button>}
        />
      ) : (
        <div className="grid gap-3">
          {saved.map((s) => {
            const applied = apply.isSuccess && apply.variables === s.job_id;
            return (
              <div key={s.job_id} className="card-hover flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link href={`/jobs/${s.job_id}`} className="font-semibold text-ink-900 hover:text-brand-700">
                    {s.jobs?.job_title ?? "Job"}
                  </Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-500">
                    <span>{s.jobs?.employers?.company_name ?? "—"}</span>
                    {s.jobs?.location && <span className="inline-flex items-center gap-1"><Icon.MapPin size={14} /> {s.jobs.location}</span>}
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      if (s.jobs?.screening_questions?.length) router.push(`/jobs/${s.job_id}`);
                      else apply.mutate(s.job_id);
                    }}
                    loading={apply.isPending && apply.variables === s.job_id}
                    disabled={applied}
                  >
                    {applied ? "Applied ✓" : "Apply"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => remove.mutate(s.job_id)}
                    loading={remove.isPending && remove.variables === s.job_id}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {apply.isError && <p className="mt-3 text-sm text-danger-600">Couldn't apply — you may have already applied to this job.</p>}
    </Card>
  );
}
