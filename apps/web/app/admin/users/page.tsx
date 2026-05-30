// Screen 32 — Candidate Management
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function AdminUsers() {
  const { data, refetch } = useQuery({ queryKey: ["admin-users"], queryFn: () => api("/api/admin/users") });
  const ban = useMutation({ mutationFn: (id: number) => api("/api/admin/ban-user", { method: "POST", body: JSON.stringify({ user_id: id }) }), onSuccess: () => refetch() });
  const del = useMutation({ mutationFn: (id: number) => api("/api/admin/delete-user", { method: "POST", body: JSON.stringify({ user_id: id }) }), onSuccess: () => refetch() });
  return (
    <div className="card overflow-x-auto">
      <h1 className="mb-3 text-xl font-bold">Candidates</h1>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-gray-500"><th>ID</th><th>Name</th><th>Email</th><th>Mobile</th><th>Profile</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>{(data?.users ?? []).map((u: any) => (
          <tr key={u.id} className="border-t">
            <td className="py-2">{u.id}</td><td>{u.name}</td><td>{u.email}</td><td>{u.mobile}</td>
            <td>{u.candidate_profiles?.[0]?.profile_score ?? 0}%</td><td>{u.status}</td>
            <td className="space-x-2">
              <button className="btn-outline" onClick={() => ban.mutate(u.id)}>Suspend</button>
              <button className="btn-outline text-red-600" onClick={() => del.mutate(u.id)}>Delete</button>
            </td>
          </tr>))}
        </tbody>
      </table>
    </div>
  );
}
