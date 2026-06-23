// Screen 10 — Recommended Jobs
"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { JobCard, type JobCardData } from "@/components/ui/JobCard";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";

type Rec = {
  job: {
    id: number;
    job_title: string;
    location?: string;
    salary_min?: number;
    salary_max?: number;
    job_type?: string;
    experience_required?: number;
    skills_required?: string | string[];
    featured_status?: boolean;
    created_at?: string;
    employers?: { company_name?: string };
  };
  match?: { total?: number };
};

function toCard(r: Rec): JobCardData {
  return {
    id: r.job.id,
    job_title: r.job.job_title,
    company_name: r.job.employers?.company_name,
    location: r.job.location,
    job_type: r.job.job_type,
    salary_min: r.job.salary_min,
    salary_max: r.job.salary_max,
    experience_required: r.job.experience_required,
    skills_required: r.job.skills_required,
    is_featured: r.job.featured_status,
    match_score: r.match?.total,
    posted_at: r.job.created_at,
  };
}

export default function Recommended() {
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const { data: ent } = useQuery({ queryKey: ["candidate-ent"], queryFn: () => api("/api/candidate/entitlements") });
  const canVerifiedFilter = (ent?.features ?? {}).verified_filter === true;
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["recs", verifiedOnly],
    queryFn: () => api(`/api/candidate/recommended-jobs${verifiedOnly ? "?verified_only=true" : ""}`),
  });
  const results: Rec[] = data?.results ?? [];

  return (
    <Card>
      <CardHeader
        title="Jobs matching your profile"
        description="Ranked by our match engine — skills, experience, location, and salary fit."
        action={
          canVerifiedFilter ? (
            <label className="flex items-center gap-2 text-sm text-ink-600">
              <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} />
              Verified employers only
            </label>
          ) : (
            <a href="/candidate/booster" className="text-sm font-semibold text-brand-700">🔒 Verified-only filter</a>
          )
        }
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
        </div>
      ) : isError ? (
        <EmptyState
          icon={<Icon.Sparkles />}
          title="Couldn't load recommendations"
          description="Something went wrong fetching your matches."
          action={<Button size="sm" onClick={() => refetch()}>Try again</Button>}
        />
      ) : results.length === 0 ? (
        <EmptyState
          icon={<Icon.Sparkles />}
          title="No matches yet"
          description="Complete your profile — add skills, experience, and a preferred location — so we can match you to the right jobs."
          action={<Button href="/candidate/profile" size="sm">Complete profile</Button>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {results.map((r) => <JobCard key={r.job.id} job={toCard(r)} />)}
        </div>
      )}
    </Card>
  );
}
