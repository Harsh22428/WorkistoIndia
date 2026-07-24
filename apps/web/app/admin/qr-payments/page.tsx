"use client";

import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { DataTable } from "@/components/ui/DataTable";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { toCsv, downloadCsv } from "@/lib/csv";

const STATUS_TABS = ["pending", "verified", "rejected"] as const;

type QrPayment = {
  id: number;
  amount: number;
  currency: string;
  payment_type: string;
  created_at: string;
  users: { name?: string | null; email?: string | null } | null;
  plans: { plan_name?: string | null } | null;
  qr: {
    utr_submitted?: string | null;
    screenshot_url?: string | null;
    submitted_at?: string | null;
    paid_at?: string | null;
    verified_at?: string | null;
    rejected_at?: string | null;
    rejection_reason?: string | null;
    admin_notes?: string | null;
  } | null;
};

export default function AdminQrPayments() {
  const qc = useQueryClient();
  const [status, setStatus] = useState<"pending" | "verified" | "rejected" | "">("pending");
  const [actionRow, setActionRow] = useState<QrPayment | null>(null);
  const [actionMode, setActionMode] = useState<"verify" | "reject" | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [activationResult, setActivationResult] = useState<any | null>(null);

  const qk = useMemo(() => ["admin-qr-payments", status], [status]);
  const { data, isLoading } = useQuery({
    queryKey: qk,
    queryFn: () =>
      api<{ rows: QrPayment[]; count: number }>(`/api/admin/qr-payments?status=${status || ""}`),
  });

  const verify = useMutation({
    mutationFn: (id: number) => api(`/api/admin/qr-payments/${id}/verify`, { method: "POST" }),
    onSuccess: (res: any) => {
      setActivationResult(res.activation ?? null);
      qc.invalidateQueries({ queryKey: ["admin-qr-payments"] });
      setActionRow(null);
    },
  });

  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      api(`/api/admin/qr-payments/${id}/reject`, {
        method: "POST",
        body: JSON.stringify({ rejection_reason: reason }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-qr-payments"] });
      setActionRow(null);
      setRejectReason("");
    },
  });

  const rows = data?.rows ?? [];

  function statusOf(row: QrPayment): string {
    if (row.qr?.verified_at) return "verified";
    if (row.qr?.rejected_at) return "rejected";
    return "pending";
  }

  function exportCsv(visibleRows: QrPayment[]) {
    const csvText = toCsv(
      ["id", "user_name", "user_email", "plan", "type", "amount", "utr", "status", "submitted_at", "paid_at", "verified_at"],
      visibleRows.map((r) => [
        r.id,
        r.users?.name ?? "",
        r.users?.email ?? "",
        r.plans?.plan_name ?? "",
        r.payment_type,
        r.amount,
        r.qr?.utr_submitted ?? "",
        statusOf(r),
        r.qr?.submitted_at ?? "",
        r.qr?.paid_at ?? "",
        r.qr?.verified_at ?? "",
      ]),
    );
    downloadCsv(`qr-payments-${status || "all"}-${new Date().toISOString().slice(0, 10)}.csv`, csvText);
  }

  const columns = [
    {
      key: "id",
      header: "ID",
      className: "w-12",
    },
    {
      key: "user",
      header: "User",
      render: (r: QrPayment) => (
        <div className="min-w-[140px]">
          <div className="font-medium text-ink-900">{r.users?.name ?? "—"}</div>
          <div className="text-xs text-ink-500">{r.users?.email ?? "—"}</div>
        </div>
      ),
      searchValue: (r: QrPayment) => `${r.users?.name ?? ""} ${r.users?.email ?? ""}`,
    },
    {
      key: "plan",
      header: "Plan / Type",
      render: (r: QrPayment) => (
        <div>
          <div className="font-medium text-ink-900">{r.plans?.plan_name ?? "—"}</div>
          <div className="text-xs text-ink-500">{r.payment_type}</div>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right" as const,
      render: (r: QrPayment) => <span className="font-mono font-medium">₹{Number(r.amount).toLocaleString("en-IN")}</span>,
      sortValue: (r: QrPayment) => Number(r.amount),
    },
    {
      key: "utr",
      header: "UTR",
      render: (r: QrPayment) => <span className="font-mono text-xs">{r.qr?.utr_submitted ?? "—"}</span>,
    },
    {
      key: "screenshot",
      header: "Screenshot",
      render: (r: QrPayment) =>
        r.qr?.screenshot_url ? (
          <a
            href={r.qr.screenshot_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-brand hover:underline"
          >
            <Icon.Eye size={14} /> View
          </a>
        ) : (
          <span className="text-ink-400">—</span>
        ),
      noSearch: true,
    },
    {
      key: "status",
      header: "Status",
      render: (r: QrPayment) => {
        const s = statusOf(r);
        return (
          <Badge
            tone={s === "verified" ? "success" : s === "rejected" ? "danger" : "warning"}
          >
            {s}
          </Badge>
        );
      },
    },
    {
      key: "date",
      header: "Submitted",
      render: (r: QrPayment) =>
        r.qr?.submitted_at ? new Date(r.qr.submitted_at).toLocaleString() : "—",
      sortValue: (r: QrPayment) => (r.qr?.submitted_at ? new Date(r.qr.submitted_at).getTime() : 0),
    },
    {
      key: "paid_at",
      header: "Paid at",
      render: (r: QrPayment) =>
        r.qr?.paid_at ? new Date(r.qr.paid_at).toLocaleString() : "—",
      sortValue: (r: QrPayment) => (r.qr?.paid_at ? new Date(r.qr.paid_at).getTime() : 0),
    },
    {
      key: "actions",
      header: "Actions",
      noSearch: true,
      render: (r: QrPayment) =>
        statusOf(r) === "pending" ? (
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => { setActionRow(r); setActionMode("verify"); }}>Verify</Button>
            <Button size="sm" variant="outline" onClick={() => { setActionRow(r); setActionMode("reject"); }}>
              Reject
            </Button>
          </div>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink-900">QR Payments</h1>
          <p className="text-sm text-ink-600">Verify UPI payments manually before activating plans.</p>
        </div>
      </div>

      <div className="card flex flex-wrap gap-2 p-2">
        {STATUS_TABS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            className={`rounded-xl px-3 py-1.5 text-sm font-medium capitalize ${
              status === s
                ? "bg-brand text-white"
                : "bg-ink-50 text-ink-600 hover:bg-ink-100"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-ink-600">Loading…</p>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(r) => r.id}
          initialSort={{ key: "date", dir: "desc" }}
          pageSize={20}
          searchable
          searchPlaceholder="Search by user, email, UTR or plan…"
          emptyMessage="No QR payments match this filter."
          toolbarRight={
            <Button variant="outline" leftIcon={<Icon.Download size={16} />} onClick={() => exportCsv(rows)}>
              Export CSV
            </Button>
          }
        />
      )}

      {actionRow && actionMode === "verify" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/60 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-pop">
            <h3 className="text-lg font-bold text-ink-900">Verify QR payment</h3>
            <div className="mt-3 space-y-2 text-sm text-ink-700">
              <p>
                <strong>User:</strong> {actionRow.users?.name} ({actionRow.users?.email})
              </p>
              <p>
                <strong>Plan / type:</strong> {actionRow.plans?.plan_name ?? "—"} / {actionRow.payment_type}
              </p>
              <p>
                <strong>Amount:</strong> ₹{Number(actionRow.amount).toLocaleString("en-IN")}
              </p>
              <p>
                <strong>UTR:</strong> {actionRow.qr?.utr_submitted}
              </p>
              {actionRow.qr?.paid_at && (
                <p>
                  <strong>Paid at:</strong> {new Date(actionRow.qr.paid_at).toLocaleString()}
                </p>
              )}
              {actionRow.qr?.screenshot_url && (
                <p>
                  <strong>Screenshot:</strong>{" "}
                  <a href={actionRow.qr.screenshot_url} target="_blank" rel="noreferrer" className="text-brand hover:underline">
                    View
                  </a>
                </p>
              )}
              <p className="rounded-xl bg-warning-50 p-3 text-warning-800">
                Confirm the UTR and amount match your bank/UPI statement before verifying.
              </p>
            </div>
            {verify.error && (
              <div className="mt-3 rounded-xl bg-danger-50 p-3 text-sm text-danger-700">
                {apiErrorMessage(verify.error)}
              </div>
            )}
            {activationResult && activationResult.status === "failed" && (
              <div className="mt-3 rounded-xl bg-danger-50 p-3 text-sm text-danger-700">
                Activation failed: {activationResult.error}
              </div>
            )}
            {activationResult && activationResult.status === "success" && (
              <div className="mt-3 rounded-xl bg-success-50 p-3 text-sm text-success-700">
                Plan activated successfully.
              </div>
            )}
            <div className="mt-5 flex gap-3">
              <Button
                loading={verify.isPending}
                onClick={() => verify.mutate(actionRow.id)}
                className="flex-1"
              >
                Verify & activate
              </Button>
              <Button variant="outline" onClick={() => { setActionRow(null); setActionMode(null); setActivationResult(null); }} disabled={verify.isPending}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      {actionRow && actionMode === "reject" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/60 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-pop">
            <h3 className="text-lg font-bold text-ink-900">Reject QR payment</h3>
            <p className="mt-1 text-sm text-ink-600">
              User will be notified and can retry. Enter a reason they can see.
            </p>
            <div className="mt-4">
              <Input
                label="Rejection reason"
                placeholder="e.g. Amount mismatch / UTR not found"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                required
              />
            </div>
            {reject.error && (
              <div className="mt-3 rounded-xl bg-danger-50 p-3 text-sm text-danger-700">
                {apiErrorMessage(reject.error)}
              </div>
            )}
            <div className="mt-5 flex gap-3">
              <Button
                variant="danger"
                loading={reject.isPending}
                disabled={!rejectReason.trim()}
                onClick={() => reject.mutate({ id: actionRow.id, reason: rejectReason.trim() })}
                className="flex-1"
              >
                Reject payment
              </Button>
              <Button variant="outline" onClick={() => { setActionRow(null); setActionMode(null); setRejectReason(""); }} disabled={reject.isPending}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
