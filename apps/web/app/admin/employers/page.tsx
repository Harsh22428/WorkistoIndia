// Screen 33 — Employer Management
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";

type Row = {
  id: number;
  company_name?: string;
  credits?: number;
  verification_status?: string;
  job_posts_remaining?: number;
  unlocks_remaining?: number;
  created_at?: string;
  users?: { name?: string; email?: string; mobile?: string };
};

function verifyTone(s?: string) {
  if (s === "verified") return "success" as const;
  if (s === "rejected") return "danger" as const;
  return "warning" as const;
}

export default function AdminEmp() {
  const { data, refetch } = useQuery({ queryKey: ["admin-emps"], queryFn: () => api("/api/admin/employers") });
  const verify = useMutation({
    mutationFn: (id: number) => api("/api/admin/verify-employer", { method: "POST", body: JSON.stringify({ employer_id: id }) }),
    onSuccess: () => refetch(),
  });

  const rows: Row[] = data?.employers ?? [];

  const columns: Column<Row>[] = [
    { key: "company_name", header: "Company", sortable: true, render: (r) => r.company_name || "—" },
    { key: "hr", header: "HR", sortable: true, searchValue: (r) => r.users?.name, sortValue: (r) => r.users?.name ?? "", render: (r) => r.users?.name || "—" },
    { key: "email", header: "Email", sortable: true, searchValue: (r) => r.users?.email, sortValue: (r) => r.users?.email ?? "", render: (r) => r.users?.email || "—" },
    {
      key: "mobile",
      header: "Phone / WhatsApp",
      sortable: true,
      searchValue: (r) => r.users?.mobile,
      sortValue: (r) => r.users?.mobile ?? "",
      render: (r) =>
        r.users?.mobile ? (
          <a className="link" href={`tel:${r.users.mobile}`}>{r.users.mobile}</a>
        ) : (
          "—"
        ),
    },
    { key: "credits", header: "Credits", sortable: true, align: "right", noSearch: true, render: (r) => r.credits ?? 0 },
    { key: "job_posts_remaining", header: "Job posts", sortable: true, align: "right", noSearch: true, render: (r) => r.job_posts_remaining ?? 0 },
    { key: "unlocks_remaining", header: "Unlocks", sortable: true, align: "right", noSearch: true, render: (r) => r.unlocks_remaining ?? 0 },
    { key: "created_at", header: "Joined", sortable: true, noSearch: true, sortValue: (r) => (r.created_at ? new Date(r.created_at) : null), render: (r) => (r.created_at ? new Date(r.created_at).toLocaleDateString() : "—") },
    {
      key: "verification_status",
      header: "Verification",
      sortable: true,
      render: (r) => <Badge tone={verifyTone(r.verification_status)}>{r.verification_status ?? "pending"}</Badge>,
    },
    {
      key: "actions",
      header: "Actions",
      noSearch: true,
      render: (r) =>
        r.verification_status !== "verified" ? (
          <button className="btn-primary btn-sm" disabled={verify.isPending} onClick={() => verify.mutate(r.id)}>
            Verify
          </button>
        ) : (
          <span className="text-xs text-gray-400">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Employers</h1>
        <span className="text-sm text-gray-500">{rows.length} total</span>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        initialSort={{ key: "company_name", dir: "asc" }}
        searchPlaceholder="Search company, HR, email…"
        emptyMessage="No employers found."
      />
    </div>
  );
}
