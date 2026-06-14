// Superadmin Activity Logs — append-only, tamper-evident audit trail.
// Reads from /api/admin/activity-logs (super_admin gated server-side).
"use client";
import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";

type Row = {
  id: number;
  created_at: string;
  actor_id: number | null;
  actor_name: string | null;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  target_type: string | null;
  target_id: number | null;
  method: string | null;
  route: string | null;
  status_code: number | null;
  ip: string | null;
  latency_ms: number | null;
  meta: unknown;
};

const ROLE_OPTIONS = [
  { value: "", label: "All roles" },
  { value: "candidate", label: "Candidate" },
  { value: "employer", label: "Employer" },
  { value: "registration_partner", label: "ARC (Authorized Registration Center)" },
  { value: "bd_partner", label: "ARC — BD Partner" },
  { value: "admin", label: "Admin" },
];

function roleTone(r?: string | null) {
  if (r === "admin") return "danger" as const;
  if (r === "employer") return "success" as const;
  if (r === "registration_partner" || r === "bd_partner") return "warning" as const;
  if (r === "candidate") return "brand" as const;
  return "muted" as const;
}

function statusTone(s?: number | null) {
  if (s == null) return "muted" as const;
  if (s >= 500) return "danger" as const;
  if (s >= 400) return "warning" as const;
  if (s >= 200 && s < 300) return "success" as const;
  return "muted" as const;
}

function isoDate(d: Date) { return d.toISOString().slice(0, 10); }
const today = new Date();
const weekAgo = new Date(today.getTime() - 7 * 86400 * 1000);

export default function AdminLogsPage() {
  const [role, setRole] = React.useState("");
  const [action, setAction] = React.useState("");
  const [from, setFrom] = React.useState(isoDate(weekAgo));
  const [to, setTo] = React.useState(isoDate(today));
  const [exporting, setExporting] = React.useState(false);

  const qs = React.useMemo(() => {
    const p = new URLSearchParams();
    if (role) p.set("role", role);
    if (action) p.set("action", action);
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    p.set("limit", "500");
    return p.toString();
  }, [role, action, from, to]);

  const { data, isFetching } = useQuery({
    queryKey: ["admin-activity-logs", qs],
    queryFn: () => api<{ rows: Row[]; count: number }>(`/api/admin/activity-logs?${qs}`),
  });
  const { data: actionsData } = useQuery({
    queryKey: ["admin-activity-logs-actions"],
    queryFn: () => api<{ actions: string[] }>("/api/admin/activity-logs/actions"),
    staleTime: 60_000,
  });

  const rows: Row[] = data?.rows ?? [];
  const total = data?.count ?? 0;

  async function exportCsv() {
    setExporting(true);
    try {
      const session = (await supabase.auth.getSession()).data.session;
      const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";
      const res = await fetch(`${base}/api/admin/activity-logs/export.csv?${qs}`, {
        headers: session ? { Authorization: `Bearer ${session.access_token}` } : {},
      });
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `activity-logs-${from}-${to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setExporting(false);
    }
  }

  function actorCell(r: Row) {
    if (r.actor_id == null) return <span className="text-gray-500">system</span>;
    if (r.actor_name || r.actor_email) {
      return (
        <div className="leading-tight">
          <div className="font-medium">{r.actor_name ?? r.actor_email}</div>
          {r.actor_email && r.actor_name && (
            <div className="text-xs text-gray-500">{r.actor_email}</div>
          )}
        </div>
      );
    }
    return <span className="text-gray-500 italic">removed user #{r.actor_id}</span>;
  }

  const columns: Column<Row>[] = [
    {
      key: "created_at",
      header: "Time",
      sortable: true,
      sortValue: (r) => new Date(r.created_at),
      render: (r) => (
        <span className="whitespace-nowrap text-sm">
          {new Date(r.created_at).toLocaleString()}
        </span>
      ),
    },
    { key: "actor", header: "Actor", render: actorCell, searchValue: (r) => `${r.actor_name ?? ""} ${r.actor_email ?? ""} ${r.actor_id ?? ""}` },
    {
      key: "actor_role",
      header: "Role",
      sortable: true,
      render: (r) => <Badge tone={roleTone(r.actor_role)}>{r.actor_role ?? "—"}</Badge>,
    },
    {
      key: "action",
      header: "Action",
      sortable: true,
      render: (r) => <code className="text-xs">{r.action}</code>,
    },
    {
      key: "target",
      header: "Target",
      noSearch: true,
      render: (r) => r.target_type ? `${r.target_type} #${r.target_id ?? "—"}` : "—",
    },
    {
      key: "status_code",
      header: "Status",
      sortable: true,
      align: "right",
      render: (r) => r.status_code != null ? <Badge tone={statusTone(r.status_code)}>{r.status_code}</Badge> : <span className="text-gray-400">—</span>,
    },
    {
      key: "route",
      header: "Route",
      render: (r) => r.route ? <code className="text-xs text-gray-600">{r.method} {r.route}</code> : "—",
    },
    {
      key: "meta",
      header: "Meta",
      noSearch: true,
      render: (r) => {
        if (!r.meta || (typeof r.meta === "object" && Object.keys(r.meta).length === 0)) {
          return <span className="text-gray-400">—</span>;
        }
        return (
          <details className="text-xs">
            <summary className="cursor-pointer text-gray-600">view</summary>
            <pre className="mt-1 max-w-md overflow-x-auto rounded bg-gray-50 p-2 text-[11px]">{JSON.stringify(r.meta, null, 2)}</pre>
          </details>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Activity Logs</h1>
          <p className="text-xs text-gray-500">
            Append-only · tamper-evident · {total.toLocaleString()} matching record{total === 1 ? "" : "s"}
            {isFetching && <span className="ml-2 text-gray-400">refreshing…</span>}
          </p>
        </div>
        <button className="btn-outline btn-sm" onClick={exportCsv} disabled={exporting || !rows.length}>
          {exporting ? "Exporting…" : "Export CSV"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-white p-3 sm:grid-cols-4">
        <label className="flex flex-col text-xs">
          <span className="mb-1 font-medium text-gray-600">Role</span>
          <select className="rounded border border-gray-300 px-2 py-1 text-sm" value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </label>
        <label className="flex flex-col text-xs">
          <span className="mb-1 font-medium text-gray-600">Action</span>
          <select className="rounded border border-gray-300 px-2 py-1 text-sm" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">All actions</option>
            {(actionsData?.actions ?? []).map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
        <label className="flex flex-col text-xs">
          <span className="mb-1 font-medium text-gray-600">From</span>
          <input type="date" className="rounded border border-gray-300 px-2 py-1 text-sm" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="flex flex-col text-xs">
          <span className="mb-1 font-medium text-gray-600">To</span>
          <input type="date" className="rounded border border-gray-300 px-2 py-1 text-sm" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        initialSort={{ key: "created_at", dir: "desc" }}
        searchPlaceholder="Search actor, action, route…"
        emptyMessage="No activity matches these filters."
      />
    </div>
  );
}
