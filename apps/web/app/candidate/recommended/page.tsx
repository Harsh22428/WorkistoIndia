// Screen 10 — Recommended Jobs
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import Link from "next/link";

export default function Recommended() {
  const { data } = useQuery({ queryKey: ["recs"], queryFn: () => api("/api/candidate/recommended-jobs") });
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">Jobs Matching Your Profile</h1>
      {(data?.results ?? []).map((r: any) => (
        <div key={r.job.id} className="card flex items-start justify-between">
          <div>
            <div className="font-semibold">{r.job.job_title}</div>
            <div className="text-sm text-gray-600">{r.job.employers?.company_name} • {r.job.location}</div>
            <div className="text-sm">₹{r.job.salary_min}–₹{r.job.salary_max}</div>
          </div>
          <div className="flex items-center gap-3">
            <span className="badge bg-green-100 text-green-800">{r.match.total}% match</span>
            <Link href={`/jobs/${r.job.id}`} className="btn-primary">View</Link>
          </div>
        </div>
      ))}
    </div>
  );
}
