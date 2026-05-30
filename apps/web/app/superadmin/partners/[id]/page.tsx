"use client";
import { useParams } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

export default function PartnerDetail() {
  const { id } = useParams<{ id: string }>();
  const { data, refetch } = useQuery({ queryKey: ["sa-partner", id], queryFn: () => api(`/api/superadmin/partners/${id}`) });
  const review = useMutation({
    mutationFn: (verdict: "cleared" | "flagged") =>
      api(`/api/superadmin/partners/${id}/review`, { method: "POST", body: JSON.stringify({ verdict }) }),
    onSuccess: () => refetch(),
  });

  const p: any = data?.partner ?? {};
  const a: any = data?.anomaly ?? {};
  const sourced: any[] = data?.sourced ?? [];
  const commissions: any[] = data?.commissions ?? [];
  const payouts: any[] = data?.payouts ?? [];
  const leads: any[] = data?.employer_leads ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">{p.name ?? `Partner #${id}`} <span className="text-ink-400">#{id}</span></h1>
        <div className="space-x-2">
          <Button variant="outline" onClick={() => review.mutate("cleared")} loading={review.isPending}>Mark not fraud</Button>
          <Button variant="outline" className="text-danger-700" onClick={() => review.mutate("flagged")}>Flag</Button>
        </div>
      </div>

      <Card>
        <CardHeader title="Anomaly signals" />
        {a.flags?.length ? (
          <ul className="space-y-1 text-sm">{a.flags.map((f: any, i: number) => (
            <li key={i}><span className="rounded bg-danger-50 px-1.5 py-0.5 text-xs text-danger-700">{f.severity}</span> {f.detail}</li>
          ))}</ul>
        ) : <div className="text-sm text-success-700">No active flags{a.verdict === "cleared" ? " (cleared by superadmin)" : ""}.</div>}
        <div className="mt-2 text-xs text-ink-500">Sourced {a.sourced_total} · never-logged-in {a.sourced_never_logged_in} · last 24h {a.registered_last_24h}</div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title={`Sourced users (${sourced.length})`} />
          <div className="max-h-64 overflow-auto text-sm">{sourced.map((u: any) => (
            <div key={u.id} className="flex justify-between border-t py-1">
              <a className="link" href={`/superadmin/trace/${u.id}`}>{u.name ?? u.email} #{u.id}</a>
              <span className={u.last_login_at ? "text-ink-500" : "text-danger-700"}>{u.last_login_at ? "active" : "never logged in"}</span>
            </div>
          ))}</div>
        </Card>
        <Card><CardHeader title={`Commissions (${commissions.length})`} />
          <div className="max-h-64 overflow-auto text-sm">{commissions.map((c: any) => (
            <div key={c.id} className="flex justify-between border-t py-1"><span>{c.event_type}</span><span>₹{c.amount} · {c.status}</span></div>
          ))}</div>
        </Card>
        <Card><CardHeader title={`Payouts (${payouts.length})`} />
          <div className="max-h-64 overflow-auto text-sm">{payouts.map((p2: any) => (
            <div key={p2.id} className="flex justify-between border-t py-1"><span>₹{p2.amount}</span><span>{p2.status}</span></div>
          ))}</div>
        </Card>
        <Card><CardHeader title={`Employer leads (${leads.length})`} />
          <div className="max-h-64 overflow-auto text-sm">{leads.map((l: any) => (
            <div key={l.id} className="border-t py-1">{new Date(l.created_at).toLocaleDateString("en-IN")} · {JSON.stringify(l.meta)}</div>
          ))}</div>
        </Card>
      </div>
    </div>
  );
}
