"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/Card";

export default function SuperadminPartners() {
  const { data } = useQuery({ queryKey: ["sa-partners"], queryFn: () => api("/api/superadmin/partners") });
  const partners: any[] = data?.partners ?? [];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Partners — ARC (Authorized Registration Center)</h1>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-ink-500">
            <th className="py-1">Partner</th><th>Role</th><th>Sourced (C/E)</th><th>Earned</th><th>Pending payout</th><th>Flags</th><th></th>
          </tr></thead>
          <tbody>{partners.map((p: any) => (
            <tr key={p.id} className={`border-t ${p.anomaly?.flags?.length ? "bg-danger-50/40" : ""}`}>
              <td className="py-2">{p.name ?? "—"} <span className="text-ink-400">#{p.id}</span><div className="text-xs text-ink-500">{p.email}</div></td>
              <td>{p.role === "bd_partner" ? "BD Partner" : "ARC (Authorized Registration Center)"}</td>
              <td>{p.sourced_candidates}/{p.sourced_employers}</td>
              <td>₹{Number(p.commission_earned ?? 0).toLocaleString("en-IN")}</td>
              <td>₹{Number(p.pending_payout ?? 0).toLocaleString("en-IN")}</td>
              <td className="space-x-1">{(p.anomaly?.flags ?? []).map((x: any, i: number) => (
                <span key={i} className="rounded bg-danger-50 px-1.5 py-0.5 text-xs text-danger-700">{x.type}</span>
              )) || null}{!p.anomaly?.flags?.length && <span className="text-xs text-success-700">clean</span>}</td>
              <td><a className="link" href={`/superadmin/partners/${p.id}`}>Inspect</a></td>
            </tr>
          ))}</tbody>
        </table>
      </Card>
    </div>
  );
}
