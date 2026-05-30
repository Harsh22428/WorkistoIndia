// Screen 12 — Saved Jobs
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import Link from "next/link";

export default function Saved() {
  const { data, refetch } = useQuery({ queryKey: ["saved"], queryFn: () => api("/api/candidate/saved-jobs") });
  const remove = useMutation({ mutationFn: (id: number) => api(`/api/candidate/save-job/${id}`, { method: "DELETE" }), onSuccess: () => refetch() });
  const apply = useMutation({ mutationFn: (id: number) => api("/api/candidate/apply-job", { method: "POST", body: JSON.stringify({ job_id: id }) }) });
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">Saved Jobs</h1>
      {(data?.saved ?? []).map((s: any) => (
        <div key={s.job_id} className="card flex items-center justify-between">
          <div>
            <Link href={`/jobs/${s.job_id}`} className="font-semibold">{s.jobs?.job_title}</Link>
            <div className="text-sm text-gray-600">{s.jobs?.employers?.company_name} • {s.jobs?.location}</div>
          </div>
          <div className="flex gap-2">
            <button className="btn-primary" onClick={() => apply.mutate(s.job_id)}>Apply</button>
            <button className="btn-outline" onClick={() => remove.mutate(s.job_id)}>Remove</button>
          </div>
        </div>
      ))}
    </div>
  );
}
