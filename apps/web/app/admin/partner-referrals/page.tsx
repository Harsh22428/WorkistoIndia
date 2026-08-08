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
  sourced_arcs?: number;
  sourced_employers?: number;
  points_earned?: number;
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

// Who each partner type is allowed to bring in. An ARC signs up candidates; a
// BD partner signs up ARC centres and candidates. Showing every partner the
// same "C · E" pair meant an ARC row carried an employer count it can never
// earn, and a BD row hid its ARC referrals entirely — so the breakdown is
// driven by role instead of being fixed.
// `one`/`many` because a count of 1 reading "1 candidates" makes the whole
// table look unproofed. ARC is an initialism and stays invariant.
type Kind = {
  key: "sourced_candidates" | "sourced_arcs" | "sourced_employers";
  one: string; many: string; tone: string;
};

const CANDIDATES: Kind = { key: "sourced_candidates", one: "candidate", many: "candidates", tone: "text-success-700" };
const ARCS: Kind = { key: "sourced_arcs", one: "ARC", many: "ARC", tone: "text-brand-700" };
const EMPLOYERS: Kind = { key: "sourced_employers", one: "employer", many: "employers", tone: "text-accent-700" };

function referralKinds(role?: string, p?: Partner): Kind[] {
  const kinds = role === "bd_partner" ? [ARCS, CANDIDATES]
    : role === "registration_partner" ? [CANDIDATES]
    : [];
  // Legacy: a handful of BD codes were used at employer signup before employers
  // moved to the lead flow. Never show a column of zeroes for it — only surface
  // it where the count is real, so old data stays auditable.
  return (p?.sourced_employers ?? 0) > 0 ? [...kinds, EMPLOYERS] : kinds;
}

function referralTotal(p: Partner): number {
  return referralKinds(p.role, p).reduce((s, k) => s + (p[k.key] ?? 0), 0);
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
      sortValue: (r) => referralTotal(r),
      render: (r) => {
        const kinds = referralKinds(r.role, r);
        if (!kinds.length) return <span className="text-ink-400">—</span>;
        return (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {kinds.map((k) => {
              const n = r[k.key] ?? 0;
              return (
                <span key={k.key} className="whitespace-nowrap text-sm">
                  {/* Zero is muted so a row with real referrals reads at a
                      glance instead of every number looking equally weighted. */}
                  <span className={n > 0 ? `font-semibold ${k.tone}` : "text-ink-300"}>{n}</span>{" "}
                  <span className={n > 0 ? "text-ink-500" : "text-ink-300"}>{n === 1 ? k.one : k.many}</span>
                </span>
              );
            })}
          </div>
        );
      },
    },
    {
      // One number, because there is no settle step to split it by. A partner
      // with points and no payout is simply someone you still owe.
      key: "points_earned", header: "Points earned", sortable: true, noSearch: true, align: "right",
      render: (r) => {
        const n = r.points_earned ?? 0;
        return <span className={n > 0 ? "font-semibold text-success-700" : "text-ink-300"}>{n.toLocaleString("en-IN")}</span>;
      },
    },
    {
      key: "total_payout", header: "Paid out", sortable: true, noSearch: true, align: "right",
      render: (r) => {
        const n = r.total_payout ?? 0;
        return <span className={n > 0 ? "text-ink-900" : "text-ink-300"}>₹{n.toLocaleString("en-IN")}</span>;
      },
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
