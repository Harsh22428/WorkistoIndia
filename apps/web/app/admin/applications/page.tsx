// Screen 35 — Applications Overview
"use client";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { toCsv, downloadCsv } from "@/lib/csv";

type Row = {
  id: number;
  application_status?: string;
  applied_date?: string;
  match_score?: number;
  users?: { name?: string; email?: string };
  jobs?: { job_title?: string };
};

function statusTone(s?: string) {
  if (s === "hired") return "success" as const;
  if (s === "rejected") return "danger" as const;
  if (s === "shortlisted" || s === "interview") return "brand" as const;
  if (s === "viewed") return "accent" as const;
  return "muted" as const;
}

export default function AdminApps() {
  const { data } = useQuery({ queryKey: ["admin-apps"], queryFn: () => api("/api/admin/applications") });
  const allRows: Row[] = data?.applications ?? [];
  const [statusFilter, setStatusFilter] = useState("");
  const [visible, setVisible] = useState<Row[]>([]);
  const statuses = useMemo(() => Array.from(new Set(allRows.map((r) => r.application_status).filter(Boolean))) as string[], [allRows]);
  const rows = useMemo(() => (statusFilter ? allRows.filter((r) => r.application_status === statusFilter) : allRows), [allRows, statusFilter]);

  function exportCsv() {
    const csv = toCsv(
      ["id", "candidate", "email", "job", "status", "applied_date"],
      visible.map((a) => [a.id, a.users?.name ?? "", a.users?.email ?? "", a.jobs?.job_title ?? "", a.application_status ?? "", a.applied_date ?? ""]),
    );
    downloadCsv(`applications_${new Date().toISOString().slice(0, 10)}.csv`, csv);
  }

  const columns: Column<Row>[] = [
    { key: "candidate", header: "Candidate", sortable: true, searchValue: (r) => `${r.users?.name ?? ""} ${r.users?.email ?? ""}`, sortValue: (r) => r.users?.name ?? "", render: (r) => r.users?.name || r.users?.email || "—" },
    { key: "job", header: "Job", sortable: true, searchValue: (r) => r.jobs?.job_title, sortValue: (r) => r.jobs?.job_title ?? "", render: (r) => r.jobs?.job_title || "—" },
    { key: "match_score", header: "Match", sortable: true, align: "right", noSearch: true, render: (r) => (r.match_score != null ? `${r.match_score}%` : "—") },
    { key: "application_status", header: "Status", sortable: true, render: (r) => <Badge tone={statusTone(r.application_status)}>{r.application_status ?? "—"}</Badge> },
    { key: "applied_date", header: "Date", sortable: true, noSearch: true, sortValue: (r) => (r.applied_date ? new Date(r.applied_date) : null), render: (r) => (r.applied_date ? new Date(r.applied_date).toLocaleDateString() : "—") },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">Applications</h1>
        <div className="flex items-center gap-2 text-sm">
          <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <button className="btn-outline btn-sm" onClick={exportCsv} disabled={visible.length === 0}>
            Export CSV
          </button>
        </div>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        initialSort={{ key: "applied_date", dir: "desc" }}
        searchPlaceholder="Search candidate, job…"
        emptyMessage="No applications match this filter."
        onVisibleRowsChange={setVisible}
      />
    </div>
  );
}
