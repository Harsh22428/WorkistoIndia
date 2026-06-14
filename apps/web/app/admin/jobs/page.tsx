// Screen 34 — Job Moderation
"use client";
import { useMemo, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";

type Row = {
  id: number;
  job_title?: string;
  location?: string;
  status?: string;
  featured_status?: boolean;
  created_at?: string;
  employers?: { company_name?: string };
};

function statusTone(s?: string) {
  if (s === "active") return "success" as const;
  if (s === "pending_approval") return "warning" as const;
  if (s === "closed" || s === "rejected") return "danger" as const;
  return "muted" as const;
}

export default function AdminJobs() {
  const { data, refetch } = useQuery({ queryKey: ["admin-jobs"], queryFn: () => api("/api/admin/jobs") });
  const approve = useMutation({
    mutationFn: (id: number) => api("/api/admin/approve-job", { method: "POST", body: JSON.stringify({ job_id: id }) }),
    onSuccess: () => refetch(),
  });
  const feature = useMutation({
    mutationFn: (id: number) =>
      api("/api/admin/feature-job", { method: "POST", body: JSON.stringify({ job_id: id, feature_type: "homepage", duration_days: 7 }) }),
    onSuccess: () => refetch(),
  });

  const allRows: Row[] = data?.jobs ?? [];
  const [statusFilter, setStatusFilter] = useState("");
  const statuses = useMemo(() => Array.from(new Set(allRows.map((r) => r.status).filter(Boolean))) as string[], [allRows]);
  const rows = useMemo(() => (statusFilter ? allRows.filter((r) => r.status === statusFilter) : allRows), [allRows, statusFilter]);
  const pendingCount = useMemo(() => allRows.filter((r) => r.status === "pending_approval").length, [allRows]);

  const columns: Column<Row>[] = [
    { key: "job_title", header: "Title", sortable: true, render: (r) => r.job_title || "—" },
    { key: "company", header: "Company", sortable: true, searchValue: (r) => r.employers?.company_name, sortValue: (r) => r.employers?.company_name ?? "", render: (r) => r.employers?.company_name || "—" },
    { key: "location", header: "Location", sortable: true, render: (r) => r.location || "—" },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (r) => (
        <span className="flex items-center gap-1">
          <Badge tone={statusTone(r.status)}>{r.status ?? "—"}</Badge>
          {r.featured_status && <Badge tone="accent">featured</Badge>}
        </span>
      ),
    },
    { key: "created_at", header: "Posted", sortable: true, noSearch: true, sortValue: (r) => (r.created_at ? new Date(r.created_at) : null), render: (r) => (r.created_at ? new Date(r.created_at).toLocaleDateString() : "—") },
    {
      key: "actions",
      header: "Actions",
      noSearch: true,
      render: (r) => (
        <div className="flex flex-wrap gap-2">
          {r.status === "pending_approval" && (
            <button className="btn-primary btn-sm" disabled={approve.isPending} onClick={() => approve.mutate(r.id)}>
              Approve
            </button>
          )}
          {!r.featured_status && (
            <button className="btn-outline btn-sm" disabled={feature.isPending} onClick={() => feature.mutate(r.id)}>
              Feature 7d
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Job Moderation</h1>
        <div className="flex items-center gap-3 text-sm">
          {pendingCount > 0 && <Badge tone="warning">{pendingCount} pending approval</Badge>}
          <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        initialSort={{ key: "created_at", dir: "desc" }}
        searchPlaceholder="Search title, company, location…"
        emptyMessage="No jobs match this filter."
      />
    </div>
  );
}
