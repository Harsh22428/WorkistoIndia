// Screen 19 — Job Management
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import Link from "next/link";
import { payWithRazorpay } from "@/lib/razorpay";

export default function EmpJobs() {
  const { data, refetch } = useQuery({ queryKey: ["emp-jobs"], queryFn: () => api("/api/employer/jobs") });
  const close = useMutation({ mutationFn: (id: number) => api(`/api/employer/jobs/${id}/close`, { method: "PUT" }), onSuccess: () => refetch() });
  return (
    <div className="card overflow-x-auto">
      <h1 className="mb-3 text-xl font-bold">Your Jobs</h1>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-gray-500"><th>Title</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
        <tbody>{(data?.jobs ?? []).map((j: any) => (
          <tr key={j.id} className="border-t">
            <td className="py-2"><Link href={`/employer/applications?job_id=${j.id}`} className="text-brand">{j.job_title}</Link></td>
            <td><span className="badge bg-gray-100">{j.status}</span></td>
            <td>{new Date(j.created_at).toLocaleDateString()}</td>
            <td className="space-x-2">
              <button className="btn-outline" onClick={() => close.mutate(j.id)}>Close</button>
              <button className="btn-outline" onClick={() => payWithRazorpay({ payment_type: "featured_job", meta: { job_id: j.id }, plan_id: undefined })}>Feature</button>
            </td>
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}
