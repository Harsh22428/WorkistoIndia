// Screen 33 — Employer Management
"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Drawer } from "@/components/ui/Drawer";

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

type EmployerUser = {
  id?: number;
  name?: string;
  email?: string;
  mobile?: string;
  status?: string;
  email_verified?: boolean;
  mobile_verified?: boolean;
  last_login_at?: string;
  created_at?: string;
};

type EmployerDetail = Row & {
  company_description?: string;
  industry?: string;
  company_logo?: string | null;
  website?: string | null;
  location?: string;
  poster_designation?: string;
  cv_downloads_remaining?: number;
  referral_code?: string | null;
  current_plan_expiry?: string | null;
  users?: EmployerUser;
};

type DetailJob = { id: number; job_title?: string; location?: string; status?: string; created_at?: string };
type DetailStats = { jobs_total: number; jobs_active: number; applications_total: number; amount_paid: number };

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
  const [selectedId, setSelectedId] = useState<number | null>(null);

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
      render: (r) => (
        <div className="flex flex-wrap gap-2">
          <button className="btn-outline btn-sm" onClick={() => setSelectedId(r.id)}>View details</button>
          {r.verification_status !== "verified" && (
            <button className="btn-primary btn-sm" disabled={verify.isPending} onClick={() => verify.mutate(r.id)}>
              Verify
            </button>
          )}
        </div>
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

      <EmployerDetailDrawer id={selectedId} onClose={() => setSelectedId(null)} />
    </div>
  );
}

// Full company profile — the screen admins use to decide whether a company is
// genuine before verifying it. Surfaces the trust signals that a fake employer
// usually can't fake: a real website, a verified email/mobile, an address, and
// a posting history that matches the account's age.
function EmployerDetailDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin-emp", id],
    queryFn: () => api<{ employer: EmployerDetail; stats: DetailStats; recent_jobs: DetailJob[] }>(`/api/admin/employers/${id}`),
    enabled: id != null,
  });
  const emp = data?.employer;
  const stats = data?.stats;

  const verify = useMutation({
    mutationFn: () => api("/api/admin/verify-employer", { method: "POST", body: JSON.stringify({ employer_id: id }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-emps"] });
      qc.invalidateQueries({ queryKey: ["admin-emp", id] });
    },
  });

  return (
    <Drawer open={id != null} onClose={onClose} title="Company profile" widthClass="max-w-lg">
      {isLoading ? (
        <div className="py-10 text-center text-sm text-ink-500">Loading…</div>
      ) : isError ? (
        <div className="py-8 text-center text-sm text-danger-700">Couldn&apos;t load details: {apiErrorMessage(error)}</div>
      ) : !emp ? null : (
        <div className="space-y-5">
          {/* Identity */}
          <div className="flex items-start gap-3">
            {emp.company_logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={emp.company_logo} alt={`${emp.company_name ?? "Company"} logo`} className="h-16 w-16 rounded-xl border border-ink-100 object-contain" />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-ink-200 text-2xs text-ink-400">
                No logo
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="font-display text-lg font-semibold text-ink-900">{emp.company_name || "—"}</div>
              <div className="text-sm text-ink-500">{emp.industry || "Industry not set"}</div>
            </div>
            <Badge tone={verifyTone(emp.verification_status)}>{emp.verification_status ?? "pending"}</Badge>
          </div>

          {/* Trust signals at a glance */}
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Jobs posted" value={String(stats?.jobs_total ?? 0)} />
            <Stat label="Active jobs" value={String(stats?.jobs_active ?? 0)} />
            <Stat label="Applications received" value={String(stats?.applications_total ?? 0)} />
            <Stat label="Amount paid" value={`₹${(stats?.amount_paid ?? 0).toLocaleString("en-IN")}`} />
          </div>

          <div className="rounded-xl border border-ink-100 bg-ink-50/50 p-3 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">Company</div>
            <Field label="Company address" value={emp.location} />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">Website</div>
              <div className="mt-0.5 text-sm">
                {emp.website ? (
                  <a className="link break-all" href={normalizeUrl(emp.website)} target="_blank" rel="noopener noreferrer nofollow">
                    {emp.website}
                  </a>
                ) : (
                  <span className="text-ink-900">— not provided</span>
                )}
              </div>
            </div>
            <Field label="Industry" value={emp.industry} />
            <Field label="About the company" value={emp.company_description} />
          </div>

          {/* HR contact + how much of it is actually verified */}
          <div className="rounded-xl border border-ink-100 p-3 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">HR contact</div>
            <Field label="Name" value={emp.users?.name} />
            <Field label="Designation" value={emp.poster_designation} />
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">Email</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-ink-900">
                {emp.users?.email || "—"}
                <Badge tone={emp.users?.email_verified ? "success" : "warning"}>
                  {emp.users?.email_verified ? "verified" : "unverified"}
                </Badge>
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">Phone / WhatsApp</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-ink-900">
                {emp.users?.mobile ? <a className="link" href={`tel:${emp.users.mobile}`}>{emp.users.mobile}</a> : "—"}
                <Badge tone={emp.users?.mobile_verified ? "success" : "warning"}>
                  {emp.users?.mobile_verified ? "verified" : "unverified"}
                </Badge>
              </div>
            </div>
            <Field label="Account status" value={emp.users?.status} />
            <Field label="Signed up" value={fmt(emp.users?.created_at ?? emp.created_at)} />
            <Field label="Last login" value={fmt(emp.users?.last_login_at)} />
          </div>

          {/* Entitlements — a fraud account usually has zero spend */}
          <div className="rounded-xl border border-ink-100 p-3 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">Plan &amp; balance</div>
            <Field label="Credits" value={String(emp.credits ?? 0)} />
            <Field label="Job posts remaining" value={String(emp.job_posts_remaining ?? 0)} />
            <Field label="Unlocks remaining" value={String(emp.unlocks_remaining ?? 0)} />
            <Field label="Plan expires" value={emp.current_plan_expiry ? fmt(emp.current_plan_expiry) : "No expiry (Free)"} />
          </div>

          {/* Posting history */}
          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-400">Recent job posts</div>
            {(data?.recent_jobs ?? []).length === 0 ? (
              <div className="rounded-xl border border-dashed border-ink-200 p-4 text-center text-sm text-ink-400">
                This company hasn&apos;t posted any jobs yet.
              </div>
            ) : (
              <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100">
                {(data?.recent_jobs ?? []).map((j) => (
                  <li key={j.id} className="flex items-center justify-between gap-2 p-2.5">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-ink-900">{j.job_title || "—"}</div>
                      <div className="text-2xs text-ink-400">
                        {j.location || "—"} · {j.created_at ? new Date(j.created_at).toLocaleDateString() : "—"}
                      </div>
                    </div>
                    <Badge tone={j.status === "active" ? "success" : j.status === "pending_approval" ? "warning" : "muted"}>
                      {j.status ?? "—"}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="sticky bottom-0 -mx-4 border-t border-ink-100 bg-white px-4 pb-1 pt-3">
            <button
              className="btn-primary btn-sm w-full"
              disabled={verify.isPending || emp.verification_status === "verified"}
              onClick={() => verify.mutate()}
            >
              {verify.isPending ? "Verifying…" : emp.verification_status === "verified" ? "Verified" : "Verify this company"}
            </button>
          </div>
        </div>
      )}
    </Drawer>
  );
}

// Employers often type "acme.com" without a scheme; without this the browser
// would resolve the href relative to /admin/employers.
function normalizeUrl(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

function fmt(value?: string | null) {
  return value ? new Date(value).toLocaleString() : "—";
}

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">{label}</div>
      <div className="mt-0.5 whitespace-pre-line text-sm text-ink-900">{value || "—"}</div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-ink-100 p-2.5">
      <div className="text-xs text-ink-400">{label}</div>
      <div className="font-display text-lg font-semibold text-ink-900">{value}</div>
    </div>
  );
}
