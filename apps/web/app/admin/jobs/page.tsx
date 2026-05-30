// Screen 34 — Job Moderation
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function AdminJobs() {
  const { data, refetch } = useQuery({ queryKey: ["admin-jobs"], queryFn: () => api("/api/admin/jobs") });
  const approve = useMutation({ mutationFn: (id: number) => api("/api/admin/approve-job", { method: "POST", body: JSON.stringify({ job_id: id }) }), onSuccess: () => refetch() });
  const feature = useMutation({ mutationFn: (id: number) => api("/api/admin/feature-job", { method: "POST", body: JSON.stringify({ job_id: id, feature_type: "homepage", duration_days: 7 }) }), onSuccess: () => refetch() });
  return (
    <div className="card overflow-x-auto">
      <h1 className="mb-3 text-xl font-bold">Job Moderation</h1>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-gray-500"><th>Title</th><th>Company</th><th>Location</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>{(data?.jobs ?? []).map((j: any) => (
          <tr key={j.id} className="border-t">
            <td className="py-2">{j.job_title}</td><td>{j.employers?.company_name}</td><td>{j.location}</td>
            <td><span className="badge bg-gray-100">{j.status}</span></td>
            <td className="space-x-2">
              {j.status === "pending_approval" && <button className="btn-primary" onClick={() => approve.mutate(j.id)}>Approve</button>}
              <button className="btn-outline" onClick={() => feature.mutate(j.id)}>Feature 7d</button>
            </td>
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}
