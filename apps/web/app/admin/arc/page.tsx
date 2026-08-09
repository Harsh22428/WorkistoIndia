// Screen — ARC (Authorized Registration Center) review + KYC approve/reject
"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Badge } from "@/components/ui/Badge";
import { Drawer } from "@/components/ui/Drawer";
import { Icon } from "@/components/ui/Icon";

type ArcUser = { name?: string; email?: string; mobile?: string; status?: string };
type Arc = {
  // null when the partner signed up but hasn't submitted any KYC yet — there
  // is no arc_profiles row to open, only an account to chase.
  id: number | null;
  user_id?: number;
  kyc_complete?: boolean;
  referral_code?: string | null;
  activation_paid?: boolean;
  activation_paid_at?: string | null;
  // Detail endpoint only — the ₹249 activation fee and its UPI submission.
  activation?: {
    paid: boolean;
    paid_at?: string | null;
    payment_id?: number | null;
    amount?: number | null;
    payment_status?: string | null;
    utr?: string | null;
    submitted_at?: string | null;
    rejected_at?: string | null;
    rejection_reason?: string | null;
  };
  center_name?: string;
  address?: string;
  center_reg_number?: string;
  gst_number?: string;
  aadhar_number?: string;
  aadhar_front_photo?: string | null;
  aadhar_back_photo?: string | null;
  aadhar_photo?: string | null; // legacy single scan (pre-0037)
  pan_number?: string | null;
  pan_photo?: string | null;
  business_reg_photo?: string | null;
  center_photo?: string | null;
  verification_status?: string;
  rejection_reason?: string;
  verified_at?: string;
  created_at?: string;
  users?: ArcUser;
};

function statusTone(s?: string) {
  if (s === "verified") return "success" as const;
  if (s === "rejected") return "danger" as const;
  return "warning" as const;
}

export default function AdminArc() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-arc"],
    queryFn: () => api<{ arcs: Arc[] }>("/api/admin/arc"),
  });
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const rows: Arc[] = data?.arcs ?? [];

  const columns: Column<Arc>[] = [
    { key: "center_name", header: "Centre", sortable: true, render: (r) => r.center_name || r.users?.name || "—" },
    { key: "hr", header: "Owner", sortable: true, searchValue: (r) => r.users?.name, sortValue: (r) => r.users?.name ?? "", render: (r) => r.users?.name || "—" },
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
      // Applicants still owing documents read as "pending" like any other
      // unreviewed row — "KYC incomplete" was alarming for what is just an
      // application in progress. The two are still told apart in the row's
      // action cell, which offers nothing to open until documents exist.
      render: (r) => <Badge tone={statusTone(r.verification_status)}>{r.verification_status ?? "pending"}</Badge>,
    },
    {
      // ₹249 activation fee. Verifying a centre that hasn't paid is the mistake
      // this column exists to prevent, so it sits next to the status.
      key: "activation_paid",
      header: "Fee",
      sortable: true,
      noSearch: true,
      sortValue: (r) => (r.activation_paid ? 1 : 0),
      render: (r) => (r.activation_paid
        ? <Badge tone="success">paid</Badge>
        : <Badge tone="muted">unpaid</Badge>),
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
        <h1 className="text-xl font-bold">ARC Partners</h1>
        <span className="text-sm text-gray-500">{rows.length} total</span>
      </div>

      {isError ? (
        <div className="card space-y-3 py-8 text-center">
          <p className="text-sm text-danger-700">Couldn&apos;t load ARC partners: {apiErrorMessage(error)}</p>
          <button className="btn-outline btn-sm" onClick={() => refetch()}>Try again</button>
        </div>
      ) : isLoading ? (
        <div className="card py-10 text-center text-sm text-ink-500">Loading ARC partners…</div>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(r) => r.user_id ?? r.id ?? 0}
          initialSort={{ key: "created_at", dir: "desc" }}
          searchPlaceholder="Search centre, owner, email, phone…"
          emptyMessage="No ARC partners have registered yet."
        />
      )}

      <ArcDetailDrawer id={selectedId} onClose={() => setSelectedId(null)} />
    </div>
  );
}

function ArcDetailDrawer({ id, onClose }: { id: number | null; onClose: () => void }) {
  const [reveal, setReveal] = useState(false);
  const qc = useQueryClient();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["admin-arc", id, reveal],
    queryFn: () => api<{ arc: Arc }>(`/api/admin/arc/${id}${reveal ? "?reveal=1" : ""}`),
    enabled: id != null,
  });
  const arc = data?.arc;

  // Approve / reject write to the same profile row, so both invalidate the list
  // and this drawer's detail query to pull the fresh verification_status.
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const refreshAfterAction = () => {
    setRejecting(false);
    setReason("");
    qc.invalidateQueries({ queryKey: ["admin-arc"] });
  };

  const approve = useMutation({
    mutationFn: () => api(`/api/admin/arc/${id}/verify`, { method: "POST" }),
    onMutate: () => setActionError(null),
    onSuccess: refreshAfterAction,
    onError: (e) => setActionError(apiErrorMessage(e)),
  });

  const reject = useMutation({
    mutationFn: () =>
      api(`/api/admin/arc/${id}/reject`, {
        method: "POST",
        body: JSON.stringify({ rejection_reason: reason.trim() }),
      }),
    onMutate: () => setActionError(null),
    onSuccess: refreshAfterAction,
    onError: (e) => setActionError(apiErrorMessage(e)),
  });

  const busy = approve.isPending || reject.isPending;

  // Reset the reveal toggle each time a different ARC is opened.
  function close() {
    setReveal(false);
    setRejecting(false);
    setReason("");
    setActionError(null);
    onClose();
  }

  return (
    <Drawer open={id != null} onClose={close} title="ARC KYC details" widthClass="max-w-md">
      {isLoading ? (
        <div className="py-10 text-center text-sm text-ink-500">Loading…</div>
      ) : isError ? (
        <div className="py-8 text-center text-sm text-danger-700">Couldn&apos;t load details: {apiErrorMessage(error)}</div>
      ) : !arc ? null : (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-display text-lg font-semibold text-ink-900">{arc.center_name || arc.users?.name || "—"}</div>
              <div className="text-sm text-ink-500">{arc.users?.name}</div>
            </div>
            <Badge tone={statusTone(arc.verification_status)}>{arc.verification_status ?? "pending"}</Badge>
          </div>

          <Field label="Email" value={arc.users?.email} />
          <Field label="Phone / WhatsApp" value={arc.users?.mobile} />
          <Field label="Centre address" value={arc.address} />
          <Field label="Centre registration no." value={arc.center_reg_number || "—"} />
          <Field label="GSTIN" value={arc.gst_number || "—"} />

          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">Aadhaar number</div>
            <div className="mt-1 flex items-center gap-3">
              <span className="font-mono text-sm text-ink-900">{arc.aadhar_number || "—"}</span>
              {!reveal ? (
                <button className="link text-xs font-semibold" onClick={() => setReveal(true)}>Reveal</button>
              ) : (
                <button className="link text-xs font-semibold" onClick={() => setReveal(false)}>Hide</button>
              )}
            </div>
            <p className="mt-1 text-2xs text-ink-400">Revealing the full number is recorded in the activity log.</p>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">PAN number</div>
            <div className="mt-1">
              <span className="font-mono text-sm text-ink-900">{arc.pan_number || "—"}</span>
            </div>
            <p className="mt-1 text-2xs text-ink-400">Revealed together with Aadhaar above.</p>
          </div>

          <PhotoBlock label="Aadhaar front side" src={arc.aadhar_front_photo} />
          <PhotoBlock label="Aadhaar back side" src={arc.aadhar_back_photo} />
          {/* Legacy: a single combined Aadhaar scan, taken before 0037 split the
              two sides. Shown only where the front slot didn't inherit it. */}
          {arc.aadhar_photo && !arc.aadhar_front_photo && (
            <PhotoBlock label="Aadhaar card photo (legacy scan)" src={arc.aadhar_photo} />
          )}
          <PhotoBlock label="PAN card photo" src={arc.pan_photo} />
          <PhotoBlock label="Business registration document" src={arc.business_reg_photo} />
          {/* Legacy: centre photo was collected before PAN/Aadhaar photos replaced it (0029) */}
          {arc.center_photo && <PhotoBlock label="Centre photo" src={arc.center_photo} />}

          {/* Activation fee — shown right above the approve/reject controls so
              the reviewer sees whether the ₹249 actually landed before acting.
              The payment itself is approved in the QR Payments queue; this is
              read-only context. */}
          <ActivationBlock activation={arc.activation} />

          {arc.verification_status === "rejected" && arc.rejection_reason && (
            <Field label="Rejection reason" value={arc.rejection_reason} />
          )}
          <Field label="Applied on" value={arc.created_at ? new Date(arc.created_at).toLocaleString() : "—"} />

          <div className="sticky bottom-0 -mx-4 border-t border-ink-100 bg-white px-4 pb-1 pt-3">
            {actionError && <p className="mb-2 text-sm text-danger-700">{actionError}</p>}
            {rejecting ? (
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wide text-ink-400" htmlFor="arc-reject-reason">
                  Reason for rejection
                </label>
                <textarea
                  id="arc-reject-reason"
                  className="input min-h-[80px] w-full"
                  placeholder="e.g. Business registration document is unreadable — please re-upload."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <p className="text-2xs text-ink-400">The centre sees this reason and can re-submit their KYC.</p>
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
                  disabled={busy || arc.verification_status === "verified"}
                  onClick={() => approve.mutate()}
                >
                  {approve.isPending ? "Approving…" : arc.verification_status === "verified" ? "Approved" : "Approve"}
                </button>
                <button
                  className="btn-outline btn-sm flex-1"
                  disabled={busy || arc.verification_status === "rejected"}
                  onClick={() => setRejecting(true)}
                >
                  {arc.verification_status === "rejected" ? "Rejected" : "Reject"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}

// ₹249 account activation fee, as seen by an ARC reviewer. Three states worth
// telling apart: nothing submitted, submitted and sitting in the QR Payments
// queue, and confirmed. Approving a centre that hasn't paid — or whose payment
// was rejected — is the mistake this is here to prevent.
function ActivationBlock({ activation }: { activation?: Arc["activation"] }) {
  const a = activation;
  const submitted = Boolean(a?.utr) && !a?.paid && !a?.rejected_at;

  return (
    <div className="rounded-xl border border-ink-200 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-ink-400">Activation fee</div>
        {a?.paid
          ? <Badge tone="success">paid</Badge>
          : a?.rejected_at
            ? <Badge tone="danger">payment rejected</Badge>
            : submitted
              ? <Badge tone="warning">awaiting verification</Badge>
              : <Badge tone="muted">not paid</Badge>}
      </div>

      <div className="mt-2 space-y-1 text-sm text-ink-700">
        <div>
          Amount:{" "}
          <span className="font-semibold text-ink-900">
            {a?.amount != null ? `₹${a.amount.toLocaleString("en-IN")}` : "₹249"}
          </span>
        </div>
        {a?.utr && <div>UTR: <span className="font-mono">{a.utr}</span></div>}
        {a?.paid_at && <div className="text-ink-500">Confirmed {new Date(a.paid_at).toLocaleString()}</div>}
        {!a?.paid && submitted && a?.submitted_at && (
          <div className="text-ink-500">Submitted {new Date(a.submitted_at).toLocaleString()}</div>
        )}
        {a?.rejected_at && a?.rejection_reason && (
          <div className="text-danger-700">Reason: {a.rejection_reason}</div>
        )}
      </div>

      {!a?.paid && (
        <p className="mt-2 text-2xs text-ink-400">
          {submitted
            ? "Approve the payment in QR Payments — this updates automatically."
            : "This centre hasn't paid the activation fee yet."}
        </p>
      )}
    </div>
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
