// Screen — Partner Referrals: every ARC/BD partner's referral code + verified
// completion-point counts, so admin can verify referrals and pay out offline.
"use client";
import { useQuery } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";

type Partner = {
  id: number;
  name?: string;
  email?: string;
  mobile?: string;
  role?: string;
  referral_code?: string | null;
  created_at?: string;
  sourced_candidates?: number;
  sourced_employers?: number;
  verified_points?: number;
  pending_points?: number;
  total_payout?: number;
};

function roleLabel(r?: string) {
  if (r === "bd_partner") return "BD Partner";
  if (r === "registration_partner") return "ARC";
  return r ?? "—";
}
function roleTone(r?: string) {
  if (r === "bd_partner") return "brand" as const;
  if (r === "registration_partner") return "success" as const;
  return "muted" as const;
}

export default function AdminPartnerReferrals() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-partner-referrals"],
    queryFn: () => api<{ partners: Partner[] }>("/api/admin/partner-referrals"),
  });

  const rows: Partner[] = data?.partners ?? [];

  const columns: Column<Partner>[] = [
    {
      key: "name", header: "Partner", sortable: true,
      searchValue: (r) => `${r.name ?? ""} ${r.email ?? ""} ${r.mobile ?? ""}`,
      render: (r) => (
        <div>
          <div className="font-medium">{r.name ?? "—"}</div>
          <div className="text-xs text-ink-500">{r.email ?? "—"}</div>
        </div>
      ),
    },
    { key: "role", header: "Type", sortable: true, render: (r) => <Badge tone={roleTone(r.role)}>{roleLabel(r.role)}</Badge> },
    {
      key: "referral_code", header: "Code", sortable: true, searchValue: (r) => r.referral_code,
      render: (r) => <span className="font-mono text-sm font-semibold">{r.referral_code ?? "—"}</span>,
    },
    {
      key: "sourced", header: "Referred", sortable: true, noSearch: true,
      sortValue: (r) => (r.sourced_candidates ?? 0) + (r.sourced_employers ?? 0),
      render: (r) => <span>{r.sourced_candidates ?? 0} C · {r.sourced_employers ?? 0} E</span>,
    },
    {
      key: "verified_points", header: "Verified pts", sortable: true, noSearch: true, align: "right",
      render: (r) => <span className="font-semibold text-success-700">{(r.verified_points ?? 0).toLocaleString("en-IN")}</span>,
    },
    {
      key: "pending_points", header: "Pending pts", sortable: true, noSearch: true, align: "right",
      render: (r) => <span className="text-warning-700">{(r.pending_points ?? 0).toLocaleString("en-IN")}</span>,
    },
    {
      key: "total_payout", header: "Paid out", sortable: true, noSearch: true, align: "right",
      render: (r) => <span>₹{(r.total_payout ?? 0).toLocaleString("en-IN")}</span>,
    },
    {
      key: "created_at", header: "Joined", sortable: true, noSearch: true,
      sortValue: (r) => (r.created_at ? new Date(r.created_at) : null),
      render: (r) => (r.created_at ? new Date(r.created_at).toLocaleDateString() : "—"),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Partner Referrals</h1>
        <span className="text-sm text-gray-500">{rows.length} partners</span>
      </div>

      {isError ? (
        <div className="card space-y-3 py-8 text-center">
          <p className="text-sm text-danger-700">Couldn&apos;t load partner referrals: {apiErrorMessage(error)}</p>
          <button className="btn-outline btn-sm" onClick={() => refetch()}>Try again</button>
        </div>
      ) : isLoading ? (
        <div className="card py-10 text-center text-sm text-ink-500">Loading partner referrals…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(r) => r.id}
          initialSort={{ key: "created_at", dir: "desc" }}
          searchPlaceholder="Search name, email, code…"
          emptyMessage="No ARC or BD partners have registered yet."
        />
      )}
    </div>
  );
}
