// Screen 35
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function AdminApps() {
  const { data } = useQuery({ queryKey: ["admin-apps"], queryFn: () => api("/api/admin/applications") });
  return (
    <div className="card overflow-x-auto">
      <h1 className="mb-3 text-xl font-bold">Applications</h1>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-gray-500"><th>Candidate</th><th>Job</th><th>Status</th><th>Date</th></tr></thead>
        <tbody>{(data?.applications ?? []).map((a: any) => (
          <tr key={a.id} className="border-t"><td className="py-2">{a.users?.name}</td><td>{a.jobs?.job_title}</td><td>{a.application_status}</td><td>{new Date(a.applied_date).toLocaleDateString()}</td></tr>
        ))}</tbody>
      </table>
    </div>
  );
}
