// Screen 22 — Candidate Search
"use client";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

type Candidate = {
  id: number;
  experience_years?: number;
  current_location?: string;
  skills?: string[];
  boost_status?: boolean;
  verified?: boolean;
  profile_score?: number;
  users?: { id?: number; name?: string };
};

export default function EmpSearch() {
  const [draft, setDraft] = useState({ skills: "", location: "", min_exp: "" });
  const [applied, setApplied] = useState({ skills: "", location: "", min_exp: "" });
  const qs = new URLSearchParams(Object.entries(applied).filter(([, v]) => v) as [string, string][]).toString();
  const { data, isLoading, isFetching } = useQuery({ queryKey: ["emp-search", qs], queryFn: () => api(`/api/employer/search-candidates?${qs}`) });
  // Express Interest: nudges the candidate with our latest active job + company
  // details so they apply quickly. Does not reveal/cost contact details.
  const message = useMutation({
    mutationFn: (candidate_id: number) =>
      api("/api/employer/express-interest", { method: "POST", body: JSON.stringify({ candidate_id }) }),
  });

  const candidates: Candidate[] = data?.candidates ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="Search candidates" description="Filter by skills, location, and experience. Boosted profiles rank first." />
        <form
          className="grid gap-3 md:grid-cols-[1fr_1fr_auto_auto]"
          onSubmit={(e) => { e.preventDefault(); setApplied(draft); }}
        >
          <input className="input" placeholder="Skills (comma separated)" value={draft.skills} onChange={(e) => setDraft({ ...draft, skills: e.target.value })} />
          <input className="input" placeholder="Location" value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} />
          <input className="input md:w-36" type="number" min={0} placeholder="Min experience" value={draft.min_exp} onChange={(e) => setDraft({ ...draft, min_exp: e.target.value })} />
          <Button type="submit" leftIcon={<Icon.Search size={14} />}>Search</Button>
        </form>
      </Card>

      {isLoading || isFetching ? (
        <div className="grid gap-3 md:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}</div>
      ) : candidates.length === 0 ? (
        <Card>
          <EmptyState icon={<Icon.Users />} title="No candidates found" description="Try widening your filters — fewer skills or a broader location." />
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {candidates.map((c) => {
            const cid = c.users?.id;
            return (
              <div key={c.id} className="card flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-ink-900">{c.users?.name ?? "Candidate"}</div>
                    <div className="text-sm text-ink-500">{c.experience_years ?? 0} yrs · {c.current_location ?? "—"}</div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {c.boost_status && <Badge tone="warning">Boosted</Badge>}
                    {c.verified && <Badge tone="success">Verified</Badge>}
                  </div>
                </div>
                {(c.skills ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {(c.skills ?? []).slice(0, 6).map((s) => <span key={s} className="chip">{s}</span>)}
                  </div>
                )}
                {cid && (
                  <div className="mt-1">
                    <Button
                      size="sm"
                      onClick={() => message.mutate(cid)}
                      loading={message.isPending && message.variables === cid}
                      disabled={message.isSuccess && message.variables === cid}
                    >
                      {message.isSuccess && message.variables === cid ? "Interest sent ✓" : "Express interest"}
                    </Button>
                    {message.isError && message.variables === cid && (
                      <p className="mt-1 text-xs text-danger-600">Post an active job first so candidates know what to apply for.</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
