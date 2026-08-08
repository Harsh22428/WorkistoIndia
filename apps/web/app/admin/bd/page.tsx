// Screen — BD (Business Development) Partner review + KYC approve/reject
"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Drawer } from "@/components/ui/Drawer";

type BdUser = { name?: string; email?: string; mobile?: string; status?: string };
type Bd = {
  // null when the partner signed up but hasn't submitted any KYC yet — there
  // is no bd_profiles row to open, only an account to chase.
  id: number | null;
  user_id?: number;
  kyc_complete?: boolean;
  referral_code?: string | null;
  area_of_operation?: string;
  company_name?: string;
  gst_number?: string;
  aadhar_number?: string;
  aadhar_front_photo?: string | null;
  aadhar_back_photo?: string | null;
  aadhar_photo?: string | null; // legacy single scan (pre-0037)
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
      // An applicant whose documents are still outstanding isn't "pending
      // review" — nothing has been submitted to review.
      render: (r) => (r.kyc_complete === false
        ? <Badge tone="warning">KYC incomplete</Badge>
        : <Badge tone={statusTone(r.verification_status)}>{r.verification_status ?? "pending"}</Badge>),
    },
    { key: "created_at", header: "Applied", sortable: true, noSearch: true, sortValue: (r) => (r.created_at ? new Date(r.created_at) : null), render: (r) => (r.created_at ? new Date(r.created_at).toLocaleDateString() : "—") },
    {
      key: "actions",
      header: "",
      noSearch: true,
      render: (r) => (r.id == null
        ? <span className="text-xs text-ink-400">Awaiting documents</span>
        : <button className="btn-outline btn-sm" onClick={() => setSelectedId(r.id)}>View KYC</button>),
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
          getRowKey={(r) => r.user_id ?? r.id ?? 0}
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
  const qc = useQueryClient();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin-bd", id, reveal],
    queryFn: () => api<{ bd: Bd }>(`/api/admin/bd/${id}${reveal ? "?reveal=1" : ""}`),
    enabled: id != null,
  });
  const bd = data?.bd;

  // Approve / reject write to the same profile row, so both invalidate the list
  // and this drawer's detail query to pull the fresh verification_status.
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const refreshAfterAction = () => {
    setRejecting(false);
    setReason("");
    qc.invalidateQueries({ queryKey: ["admin-bd"] });
  };

  const approve = useMutation({
    mutationFn: () => api(`/api/admin/bd/${id}/verify`, { method: "POST" }),
    onMutate: () => setActionError(null),
    onSuccess: refreshAfterAction,
    onError: (e) => setActionError(apiErrorMessage(e)),
  });

  const reject = useMutation({
    mutationFn: () =>
      api(`/api/admin/bd/${id}/reject`, {
        method: "POST",
        body: JSON.stringify({ rejection_reason: reason.trim() }),
      }),
    onMutate: () => setActionError(null),
    onSuccess: refreshAfterAction,
    onError: (e) => setActionError(apiErrorMessage(e)),
  });

  const busy = approve.isPending || reject.isPending;

  function close() {
    setReveal(false);
    setRejecting(false);
    setReason("");
    setActionError(null);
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
          <PhotoBlock label="Aadhaar front side" src={bd.aadhar_front_photo} />
          <PhotoBlock label="Aadhaar back side" src={bd.aadhar_back_photo} />
          {/* Legacy: a single combined Aadhaar scan, taken before 0037 split the
              two sides. Shown only where the front slot didn't inherit it. */}
          {bd.aadhar_photo && !bd.aadhar_front_photo && (
            <PhotoBlock label="Aadhaar card photo (legacy scan)" src={bd.aadhar_photo} />
          )}
          <PhotoBlock label="PAN card photo" src={bd.pan_photo} />

          {bd.verification_status === "rejected" && bd.rejection_reason && (
            <Field label="Rejection reason" value={bd.rejection_reason} />
          )}
          <Field label="Applied on" value={bd.created_at ? new Date(bd.created_at).toLocaleString() : "—"} />

          <div className="sticky bottom-0 -mx-4 border-t border-ink-100 bg-white px-4 pb-1 pt-3">
            {actionError && <p className="mb-2 text-sm text-danger-700">{actionError}</p>}
            {rejecting ? (
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-ink-400" htmlFor="bd-reject-reason">
                  Reason for rejection
                </label>
                <textarea
                  id="bd-reject-reason"
                  className="input min-h-[80px] w-full"
                  placeholder="e.g. Aadhaar photo is blurred — please re-upload."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <p className="text-2xs text-ink-400">The partner sees this reason and can re-submit their KYC.</p>
                <div className="flex gap-2">
                  <button
                    className="btn-danger btn-sm"
                    disabled={busy || reason.trim().length < 3}
                    onClick={() => reject.mutate()}
                  >
                    {reject.isPending ? "Rejecting…" : "Confirm reject"}
                  </button>
                  <button className="btn-outline btn-sm" disabled={busy} onClick={() => { setRejecting(false); setReason(""); }}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <button
                  className="btn-primary btn-sm flex-1"
                  disabled={busy || bd.verification_status === "verified"}
                  onClick={() => approve.mutate()}
                >
                  {approve.isPending ? "Approving…" : bd.verification_status === "verified" ? "Approved" : "Approve"}
                </button>
                <button
                  className="btn-outline btn-sm flex-1"
                  disabled={busy || bd.verification_status === "rejected"}
                  onClick={() => setRejecting(true)}
                >
                  {bd.verification_status === "rejected" ? "Rejected" : "Reject"}
                </button>
              </div>
            )}
          </div>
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
