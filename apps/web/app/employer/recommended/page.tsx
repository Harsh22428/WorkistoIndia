// Screen 21 — AI Recommended Candidates
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useState } from "react";

export default function EmpRec() {
  const { data: jobs } = useQuery({ queryKey: ["emp-jobs-rec"], queryFn: () => api("/api/employer/jobs") });
  const [sel, setSel] = useState("");
  const { data } = useQuery({ enabled: !!sel, queryKey: ["rec", sel], queryFn: () => api(`/api/employer/recommended-candidates/${sel}`) });
  return (
    <div className="space-y-4">
      <select className="input max-w-sm" value={sel} onChange={(e) => setSel(e.target.value)}>
        <option value="">Select job…</option>
        {(jobs?.jobs ?? []).map((j: any) => <option key={j.id} value={j.id}>{j.job_title}</option>)}
      </select>
      <div className="grid gap-3 md:grid-cols-2">
        {(data?.results ?? []).map((r: any, i: number) => (
          <div key={i} className="card flex items-center justify-between">
            <div>
              <div className="font-semibold">{r.candidate.users?.name}</div>
              <div className="text-sm text-gray-600">{r.candidate.experience_years} yrs • {r.candidate.current_location}</div>
              <div className="mt-1 text-xs">{(r.candidate.skills ?? []).join(", ")}</div>
            </div>
            <span className="badge bg-green-100 text-green-700">{r.match.total}% match</span>
          </div>
        ))}
      </div>
    </div>
  );
}
