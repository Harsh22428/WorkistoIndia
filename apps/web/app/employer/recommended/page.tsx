// Screen 21 — AI Recommended Candidates
"use client";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

type Result = {
  candidate: {
    user_id?: number;
    experience_years?: number;
    current_location?: string;
    skills?: string[];
    boost_status?: boolean;
    users?: { id?: number; name?: string };
  };
  match: { total?: number };
};

export default function EmpRec() {
  const { data: jobs } = useQuery({ queryKey: ["emp-jobs-rec"], queryFn: () => api("/api/employer/jobs") });
  const [sel, setSel] = useState("");
  const { data, isLoading, isFetching } = useQuery({
    enabled: !!sel,
    queryKey: ["rec", sel],
    queryFn: () => api(`/api/employer/recommended-candidates/${sel}`),
  });
  const message = useMutation({
    mutationFn: (candidate_id: number) =>
      api("/api/employer/message", { method: "POST", body: JSON.stringify({ candidate_id, message: "A recruiter is interested in your profile. Log in to view the opportunity." }) }),
  });

  const results: Result[] = data?.results ?? [];
  const jobList = jobs?.jobs ?? [];

  return (
    <Card>
      <CardHeader title="AI-recommended candidates" description="Best-fit candidates for a job, ranked by our match engine." />

      <div className="mb-4 max-w-sm">
        <select className="select" value={sel} onChange={(e) => setSel(e.target.value)} aria-label="Select job">
          <option value="">Select a job…</option>
          {jobList.map((j: any) => <option key={j.id} value={j.id}>{j.job_title}</option>)}
        </select>
      </div>

      {!sel ? (
        <EmptyState icon={<Icon.Sparkles />} title="Pick a job" description="Choose one of your jobs to see matching candidates." />
      ) : isLoading || isFetching ? (
        <div className="grid gap-3 md:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>
      ) : results.length === 0 ? (
        <EmptyState icon={<Icon.Users />} title="No matches yet" description="No candidates match this job's requirements right now." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {results.map((r, i) => {
            const cid = r.candidate.users?.id ?? r.candidate.user_id;
            return (
              <div key={i} className="card flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-ink-900">{r.candidate.users?.name ?? "Candidate"}</div>
                    <div className="text-sm text-ink-500">{r.candidate.experience_years ?? 0} yrs · {r.candidate.current_location ?? "—"}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge tone="success">{r.match.total ?? 0}% match</Badge>
                    {r.candidate.boost_status && <Badge tone="warning">Boosted</Badge>}
                  </div>
                </div>
                {(r.candidate.skills ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {(r.candidate.skills ?? []).slice(0, 6).map((s) => <span key={s} className="chip">{s}</span>)}
                  </div>
                )}
                {cid && (
                  <div className="mt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => message.mutate(cid)}
                      loading={message.isPending && message.variables === cid}
                      disabled={message.isSuccess && message.variables === cid}
                    >
                      {message.isSuccess && message.variables === cid ? "Message sent ✓" : "Express interest"}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
