// Screen 32 — Candidate Management
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";

type Row = {
  id: number;
  name?: string;
  email?: string;
  mobile?: string;
  status?: string;
  created_at?: string;
  candidate_profiles?: { profile_score?: number }[];
};

function statusTone(s?: string) {
  if (s === "suspended") return "danger" as const;
  if (s === "active") return "success" as const;
  return "muted" as const;
}

export default function AdminUsers() {
  const { data, refetch } = useQuery({ queryKey: ["admin-users"], queryFn: () => api("/api/admin/users") });
  const ban = useMutation({
    mutationFn: (id: number) => api("/api/admin/ban-user", { method: "POST", body: JSON.stringify({ user_id: id }) }),
    onSuccess: () => refetch(),
  });
  const del = useMutation({
    mutationFn: (id: number) => api("/api/admin/delete-user", { method: "POST", body: JSON.stringify({ user_id: id }) }),
    onSuccess: () => refetch(),
  });

  const rows: Row[] = data?.users ?? [];
  const score = (r: Row) => r.candidate_profiles?.[0]?.profile_score ?? 0;

  const columns: Column<Row>[] = [
    { key: "id", header: "ID", sortable: true, align: "right" },
    { key: "name", header: "Name", sortable: true, render: (r) => r.name || "—" },
    { key: "email", header: "Email", sortable: true, render: (r) => r.email || "—" },
    { key: "mobile", header: "Mobile", render: (r) => r.mobile || "—" },
    { key: "profile", header: "Profile", sortable: true, align: "right", sortValue: score, noSearch: true, render: (r) => `${score(r)}%` },
    {
      key: "status",
      header: "Status",
      sortable: true,
      render: (r) => <Badge tone={statusTone(r.status)}>{r.status ?? "active"}</Badge>,
    },
    {
      // Sorts on the real timestamp, not the formatted string, so the order is
      // chronological rather than alphabetical. Same shape as the "Applied"
      // column on the ARC/BD queues.
      key: "created_at",
      header: "Registered",
      sortable: true,
      noSearch: true,
      sortValue: (r) => (r.created_at ? new Date(r.created_at) : null),
      render: (r) => {
        if (!r.created_at) return <span className="text-ink-300">—</span>;
        const d = new Date(r.created_at);
        return (
          // Date is what's scanned; the exact time is there on hover for when
          // two signups on the same day need separating.
          <span title={d.toLocaleString()} className="whitespace-nowrap">
            {d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
          </span>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      noSearch: true,
      render: (r) => (
        <div className="flex flex-wrap gap-2">
          <button
            className="btn-outline btn-sm"
            disabled={r.status === "suspended" || ban.isPending}
            onClick={() => ban.mutate(r.id)}
          >
            {r.status === "suspended" ? "Suspended" : "Suspend"}
          </button>
          <button
            className="btn-outline btn-sm text-red-600"
            disabled={del.isPending}
            onClick={() => {
              if (confirm(`Permanently delete ${r.name || r.email || `user #${r.id}`}? This cannot be undone.`)) del.mutate(r.id);
            }}
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Candidates</h1>
        <span className="text-sm text-gray-500">{rows.length} total</span>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        initialSort={{ key: "id", dir: "desc" }}
        searchPlaceholder="Search name, email, mobile…"
        emptyMessage="No candidates found."
      />
    </div>
  );
}
