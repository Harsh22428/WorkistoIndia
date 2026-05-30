"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Stat } from "@/components/ui/Stat";
import { Card, CardHeader } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";

export default function SuperadminHome() {
  const { data } = useQuery({ queryKey: ["sa-summary"], queryFn: () => api("/api/superadmin/summary") });
  const d: any = data ?? {};
  const flagged: any[] = d.flagged_partners ?? [];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat label="Total events" value={(d.total_events ?? 0).toLocaleString("en-IN")} icon={<Icon.Document size={16} />} tone="brand" />
        <Stat label="Events (24h)" value={(d.events_last_24h ?? 0).toLocaleString("en-IN")} icon={<Icon.TrendingUp size={16} />} tone="accent" />
        <Stat label="Open anomaly flags" value={d.open_anomaly_flags ?? 0} icon={<Icon.ShieldCheck size={16} />} tone={(d.open_anomaly_flags ?? 0) > 0 ? "warning" : "success"} />
      </div>

      <Card>
        <CardHeader title="Flagged partners (ARC)" description="Partners with active anomaly signals — review before paying commissions" />
        {flagged.length === 0 ? (
          <div className="py-6 text-center text-sm text-ink-500">No anomaly flags. The partner channel looks clean.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-ink-500"><th className="py-1">Partner</th><th>Sourced</th><th>Never logged in</th><th>Last 1h</th><th>Flags</th><th></th></tr></thead>
              <tbody>{flagged.map((f: any) => (
                <tr key={f.partner_id} className="border-t">
                  <td className="py-2">#{f.partner_id}</td>
                  <td>{f.sourced_total}</td>
                  <td>{f.sourced_never_logged_in} ({Math.round((f.never_logged_in_ratio ?? 0) * 100)}%)</td>
                  <td>{f.registered_last_1h}</td>
                  <td className="space-x-1">{f.flags.map((x: any, i: number) => (
                    <span key={i} className="rounded bg-danger-50 px-1.5 py-0.5 text-xs text-danger-700">{x.type}</span>
                  ))}</td>
                  <td><a className="link" href={`/superadmin/partners/${f.partner_id}`}>Inspect</a></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
