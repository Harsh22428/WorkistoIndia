"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

const ROLES = ["", "candidate", "employer", "registration_partner", "bd_partner", "admin"];
const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export default function SuperadminTimeline() {
  const [role, setRole] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [offset, setOffset] = useState(0);
  const limit = 100;

  const qs = new URLSearchParams();
  if (role) qs.set("actor_role", role);
  if (action) qs.set("action", action);
  if (from) qs.set("from", from);
  if (to) qs.set("to", to);
  qs.set("limit", String(limit));
  qs.set("offset", String(offset));

  const { data, isFetching } = useQuery({
    queryKey: ["sa-timeline", role, action, from, to, offset],
    queryFn: () => api(`/api/superadmin/timeline?${qs.toString()}`),
  });
  const events: any[] = data?.events ?? [];

  async function exportCsv() {
    if (!from || !to) { alert("Set a from and to date to export."); return; }
    const ex = new URLSearchParams({ from, to, format: "csv" });
    if (role) ex.set("actor_role", role);
    const { data: sess } = await supabase.auth.getSession();
    const res = await fetch(`${API_BASE}/api/superadmin/export?${ex.toString()}`, {
      headers: sess.session ? { Authorization: `Bearer ${sess.session.access_token}` } : {},
    });
    if (res.status === 413) { alert((await res.json()).message); return; }
    if (!res.ok) { alert("Export failed."); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `activity_${from}_${to}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Activity timeline</h1>
        <Button variant="outline" onClick={exportCsv}>Export CSV</Button>
      </div>

      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="field"><span className="label">Actor role</span>
            <select className="input" value={role} onChange={(e) => { setRole(e.target.value); setOffset(0); }}>
              {ROLES.map((r) => <option key={r} value={r}>{r || "All roles"}</option>)}
            </select>
          </label>
          <label className="field"><span className="label">Action contains</span>
            <input className="input" value={action} onChange={(e) => { setAction(e.target.value); setOffset(0); }} placeholder="commission / http.POST" />
          </label>
          <label className="field"><span className="label">From</span>
            <input type="date" className="input" value={from} onChange={(e) => { setFrom(e.target.value); setOffset(0); }} />
          </label>
          <label className="field"><span className="label">To</span>
            <input type="date" className="input" value={to} onChange={(e) => { setTo(e.target.value); setOffset(0); }} />
          </label>
          <div className="flex items-end text-sm text-ink-500">{isFetching ? "Loading…" : `${events.length} rows`}</div>
        </div>
      </Card>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-ink-500"><th className="py-1">Time</th><th>Actor</th><th>Role</th><th>Action</th><th>Target</th><th>Status</th><th>IP</th></tr></thead>
          <tbody>{events.map((e: any) => (
            <tr key={`${e.id}-${e.created_at}`} className="border-t">
              <td className="py-2 whitespace-nowrap">{new Date(e.created_at).toLocaleString("en-IN")}</td>
              <td>{e.actor_id ? <a className="link" href={`/superadmin/trace/${e.actor_id}`}>#{e.actor_id}</a> : "—"}</td>
              <td>{e.actor_role}</td>
              <td className="font-mono text-xs">{e.action}</td>
              <td>{e.target_type ? `${e.target_type}#${e.target_id ?? "?"}` : "—"}</td>
              <td>{e.status_code ?? "—"}</td>
              <td className="text-xs text-ink-500">{e.ip ?? "—"}</td>
            </tr>
          ))}</tbody>
        </table>
        <div className="mt-3 flex justify-between">
          <Button variant="ghost" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>Previous</Button>
          <Button variant="ghost" disabled={events.length < limit} onClick={() => setOffset(offset + limit)}>Next</Button>
        </div>
      </Card>
    </div>
  );
}
