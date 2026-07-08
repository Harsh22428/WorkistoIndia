// Screen 37 — Career Services Control
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { useState } from "react";

type Plan = { id: number; plan_name: string; price: number; active: boolean };

export default function AdminServices() {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["admin-services"],
    queryFn: () => api<{ plans: Plan[] }>("/api/admin/services"),
  });
  const update = useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Partial<Plan> }) =>
      api(`/api/admin/services/${id}`, { method: "PUT", body: JSON.stringify(patch) }),
    onSuccess: () => refetch(),
  });

  const plans = data?.plans ?? [];

  return (
    <div className="card overflow-x-auto">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-xl font-bold">Career Services</h1>
        {isFetching && !isLoading && <span className="text-xs text-ink-400">Refreshing…</span>}
      </div>

      {isLoading ? (
        <div className="py-10 text-center text-sm text-ink-500">Loading plans…</div>
      ) : isError ? (
        <div className="space-y-3 py-8 text-center">
          <p className="text-sm text-danger-700">Couldn't load plans: {apiErrorMessage(error)}</p>
          <button className="btn-outline btn-sm" onClick={() => refetch()}>Try again</button>
        </div>
      ) : plans.length === 0 ? (
        <div className="py-10 text-center text-sm text-ink-500">No plans found.</div>
      ) : (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-gray-500"><th>Plan</th><th>Price</th><th>Active</th><th></th></tr></thead>
          <tbody>
            {plans.map((p) => (
              <ServiceRow
                key={p.id}
                p={p}
                saving={update.isPending && update.variables?.id === p.id}
                onSave={(patch) => update.mutate({ id: p.id, patch })}
              />
            ))}
          </tbody>
        </table>
      )}

      {update.isError && (
        <p className="mt-3 text-sm text-danger-700">Save failed: {apiErrorMessage(update.error)}</p>
      )}
    </div>
  );
}

function ServiceRow({ p, onSave, saving }: { p: Plan; onSave: (patch: Partial<Plan>) => void; saving: boolean }) {
  const [price, setPrice] = useState(p.price);
  const [active, setActive] = useState(p.active);
  return (
    <tr className="border-t">
      <td className="py-2">{p.plan_name}</td>
      <td><input className="input w-24" type="number" value={price} onChange={(e) => setPrice(Number(e.target.value))} /></td>
      <td><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /></td>
      <td>
        <button className="btn-primary" disabled={saving} onClick={() => onSave({ price, active })}>
          {saving ? "Saving…" : "Save"}
        </button>
      </td>
    </tr>
  );
}
