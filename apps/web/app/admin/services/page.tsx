// Screen 37 — Career Services Control
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useState } from "react";

export default function AdminServices() {
  const { data, refetch } = useQuery({ queryKey: ["plans-all"], queryFn: () => api("/api/plans") });
  const update = useMutation({
    mutationFn: ({ id, patch }: any) => api(`/api/admin/services/${id}`, { method: "PUT", body: JSON.stringify(patch) }),
    onSuccess: () => refetch(),
  });
  return (
    <div className="card overflow-x-auto">
      <h1 className="mb-3 text-xl font-bold">Career Services</h1>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-gray-500"><th>Plan</th><th>Price</th><th>Active</th><th></th></tr></thead>
        <tbody>{(data?.plans ?? []).map((p: any) => <ServiceRow key={p.id} p={p} onSave={(patch: any) => update.mutate({ id: p.id, patch })} />)}</tbody>
      </table>
    </div>
  );
}
function ServiceRow({ p, onSave }: any) {
  const [price, setPrice] = useState(p.price);
  const [active, setActive] = useState(p.active);
  return (
    <tr className="border-t">
      <td className="py-2">{p.plan_name}</td>
      <td><input className="input w-24" type="number" value={price} onChange={(e) => setPrice(Number(e.target.value))} /></td>
      <td><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /></td>
      <td><button className="btn-primary" onClick={() => onSave({ price, active })}>Save</button></td>
    </tr>
  );
}
