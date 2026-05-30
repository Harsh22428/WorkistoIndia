// Screen 33 — Employer Management
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function AdminEmp() {
  const { data, refetch } = useQuery({ queryKey: ["admin-emps"], queryFn: () => api("/api/admin/employers") });
  const verify = useMutation({ mutationFn: (id: number) => api("/api/admin/verify-employer", { method: "POST", body: JSON.stringify({ employer_id: id }) }), onSuccess: () => refetch() });
  return (
    <div className="card overflow-x-auto">
      <h1 className="mb-3 text-xl font-bold">Employers</h1>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-gray-500"><th>Company</th><th>HR</th><th>Email</th><th>Credits</th><th>Verification</th><th>Actions</th></tr></thead>
        <tbody>{(data?.employers ?? []).map((e: any) => (
          <tr key={e.id} className="border-t">
            <td className="py-2">{e.company_name}</td><td>{e.users?.name}</td><td>{e.users?.email}</td><td>{e.credits}</td>
            <td><span className="badge bg-gray-100">{e.verification_status}</span></td>
            <td>{e.verification_status !== "verified" && <button className="btn-primary" onClick={() => verify.mutate(e.id)}>Verify</button>}</td>
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}
