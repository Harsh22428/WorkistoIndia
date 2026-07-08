// Screen — BD (Business Development) Partner review (view-only)
"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Drawer } from "@/components/ui/Drawer";

type BdUser = { name?: string; email?: string; mobile?: string; status?: string };
type Bd = {
  id: number;
  area_of_operation?: string;
  company_name?: string;
  gst_number?: string;
  aadhar_number?: string;
  aadhar_photo?: string | null;
  pan_number?: string;
  pan_photo?: string | null;
  bank_account_name?: string;
  bank_account_number?: string;
  bank_ifsc?: string;
  verification_status?: string;
  rejection_reason?: string;
  verified_at?: string;
  created_at?: string;
  users?: BdUser;
};

function statusTone(s?: string) {
  if (s === "verified") return "success" as const;
  if (s === "rejected") return "danger" as const;
  return "warning" as const;
}

export default function AdminBd() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-bd"],
    queryFn: () => api<{ bds: Bd[] }>("/api/admin/bd"),
  });
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const rows: Bd[] = data?.bds ?? [];

  const columns: Column<Bd>[] = [
    { key: "hr", header: "Partner", sortable: true, searchValue: (r) => r.users?.name, sortValue: (r) => r.users?.name ?? "", render: (r) => r.users?.name || "—" },
    { key: "area_of_operation", header: "Area", sortable: true, render: (r) => r.area_of_operation || "—" },
    { key: "email", header: "Email", sortable: true, searchValue: (r) => r.users?.email, sortValue: (r) => r.users?.email ?? "", render: (r) => r.users?.email || "—" },
    {
      key: "mobile",
      header: "Phone / WhatsApp",
      sortable: true,
      searchValue: (r) => r.users?.mobile,
      sortValue: (r) => r.users?.mobile ?? "",
      render: (r) => (r.users?.mobile ? <a className="link" href={`tel:${r.users.mobile}`}>{r.users.mobile}</a> : "—"),
    },
    {
      key: "verification_status",
      header: "Status",
      sortable: true,
      render: (r) => <Badge tone={statusTone(r.verification_status)}>{r.verification_status ?? "pending"}</Badge>,
    },
    { key: "created_at", header: "Applied", sortable: true, noSearch: true, sortValue: (r) => (r.created_at ? new Date(r.created_at) : null), render: (r) => (r.created_at ? new Date(r.created_at).toLocaleDateString() : "—") },
    {
      key: "actions",
      header: "",
      noSearch: true,
      render: (r) => (
        <button className="btn-outline btn-sm" onClick={() => setSelectedId(r.id)}>View KYC</button>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">BD Partners</h1>
        <span className="text-sm text-gray-500">{rows.length} total</span>
      </div>

      {isError ? (
        <div className="card space-y-3 py-8 text-center">
          <p className="text-sm text-danger-700">Couldn&apos;t load BD partners: {apiErrorMessage(error)}</p>
          <button className="btn-outline btn-sm" onClick={() => refetch()}>Try again</button>
        </div>
      ) : isLoading ? (
        <div className="card py-10 text-center text-sm text-ink-500">Loading BD partners…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(r) => r.id}
          initialSort={{ key: "created_at", dir: "desc" }}
          searchPlaceholder="Search partner, area, email, phone…"
          emptyMessage="No BD partners have registered yet."
        />
      )}

      <BdDetailDrawer id={selectedId} onClose={() => setSelectedId(null)} />
    </div>
  );
}

function BdDetailDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
  const [reveal, setReveal] = useState(false);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin-bd", id, reveal],
    queryFn: () => api<{ bd: Bd }>(`/api/admin/bd/${id}${reveal ? "?reveal=1" : ""}`),
    enabled: id != null,
  });
  const bd = data?.bd;

  function close() {
    setReveal(false);
    onClose();
  }

  return (
    <Drawer open={id != null} onClose={close} title="BD Partner KYC details" widthClass="max-w-md">
      {isLoading ? (
        <div className="py-10 text-center text-sm text-ink-500">Loading…</div>
      ) : isError ? (
        <div className="py-8 text-center text-sm text-danger-700">Couldn&apos;t load details: {apiErrorMessage(error)}</div>
      ) : !bd ? null : (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-display text-lg font-semibold text-ink-900">{bd.users?.name || "—"}</div>
              <div className="text-sm text-ink-500">{bd.area_of_operation}</div>
            </div>
            <Badge tone={statusTone(bd.verification_status)}>{bd.verification_status ?? "pending"}</Badge>
          </div>

          <Field label="Email" value={bd.users?.email} />
          <Field label="Phone / WhatsApp" value={bd.users?.mobile} />
          <Field label="Area / city of operation" value={bd.area_of_operation} />
          <Field label="Company / firm" value={bd.company_name || "—"} />
          <Field label="GSTIN" value={bd.gst_number || "—"} />

          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">Aadhaar / PAN</div>
            <div className="mt-1 flex items-center gap-3">
              <span className="font-mono text-sm text-ink-900">{bd.aadhar_number || "—"}</span>
              <span className="text-ink-300">·</span>
              <span className="font-mono text-sm text-ink-900">{bd.pan_number || "—"}</span>
              {!reveal ? (
                <button className="link text-xs font-semibold" onClick={() => setReveal(true)}>Reveal</button>
              ) : (
                <button className="link text-xs font-semibold" onClick={() => setReveal(false)}>Hide</button>
              )}
            </div>
            <p className="mt-1 text-2xs text-ink-400">Revealing the full numbers is recorded in the activity log.</p>
          </div>

          {/* Bank details */}
          <div className="rounded-xl border border-ink-100 bg-ink-50/50 p-3 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">Bank (payouts)</div>
            <Field label="Account holder" value={bd.bank_account_name || "—"} />
            <Field label="Account number" value={bd.bank_account_number || "—"} />
            <Field label="IFSC" value={bd.bank_ifsc || "—"} />
          </div>

          {/* Document photos */}
          <PhotoBlock label="Aadhaar card photo" src={bd.aadhar_photo} />
          <PhotoBlock label="PAN card photo" src={bd.pan_photo} />

          {bd.verification_status === "rejected" && bd.rejection_reason && (
            <Field label="Rejection reason" value={bd.rejection_reason} />
          )}
          <Field label="Applied on" value={bd.created_at ? new Date(bd.created_at).toLocaleString() : "—"} />
        </div>
      )}
    </Drawer>
  );
}

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">{label}</div>
      <div className="mt-0.5 text-sm text-ink-900">{value || "—"}</div>
    </div>
  );
}

function PhotoBlock({ label, src }: { label: string; src?: string | null }) {
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-400">{label}</div>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={label} className="w-full rounded-xl border border-ink-100 object-cover" />
      ) : (
        <div className="rounded-xl border border-dashed border-ink-200 p-6 text-center text-sm text-ink-400">No photo uploaded</div>
      )}
    </div>
  );
}
