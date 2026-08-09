"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { api, apiForm, apiErrorMessage } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Icon } from "@/components/ui/Icon";

type QrOrder = {
  payment_id: number;
  gateway: "qr_code";
  amount: number;
  upi_id: string;
  qr_image_url: string;
  upi_uri: string;
  expiry_at: string;
};

type QrStatus = {
  payment: { payment_status: "pending" | "success" | "failed" };
  qr: {
    utr_submitted?: string | null;
    screenshot_url?: string | null;
    submitted_at?: string | null;
    paid_at?: string | null;
    verified_at?: string | null;
    rejected_at?: string | null;
    rejection_reason?: string | null;
  };
};

function formatDateTimeLocal(d: Date): string {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function QrPaymentModal({
  order,
  onClose,
  onSuccess,
  onError,
}: {
  order: QrOrder;
  onClose: () => void;
  onSuccess: () => void;
  onError: (message: string) => void;
}) {
  const [utr, setUtr] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [paidAt, setPaidAt] = useState(() => formatDateTimeLocal(new Date()));
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [status, setStatus] = useState<QrStatus | null>(null);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now());
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const expiryMs = new Date(order.expiry_at).getTime();
  const expired = now >= expiryMs;
  const minutesLeft = Math.max(0, Math.ceil((expiryMs - now) / 60_000));

  // Countdown timer.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(id);
  }, []);

  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const pollStatus = useCallback(async () => {
    try {
      const data = await api<QrStatus>(`/api/payment/qr/${order.payment_id}`);
      setStatus(data);
      if (data.payment.payment_status === "success") {
        stopPolling();
        onSuccess();
      } else if (data.payment.payment_status === "failed" && data.qr.rejected_at) {
        stopPolling();
      }
    } catch {
      // Polling errors are non-fatal; keep trying.
    }
  }, [order.payment_id, onSuccess, stopPolling]);

  // Start polling once the user has submitted the UTR.
  useEffect(() => {
    if (!submitted) return;
    pollStatus();
    intervalRef.current = setInterval(pollStatus, 10_000);
    return () => stopPolling();
  }, [submitted, pollStatus, stopPolling]);

  // Either proof is enough for an admin to match the payment against the bank
  // statement, so we ask for one, not both.
  const hasProof = utr.trim().length >= 6 || file != null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!hasProof) return;
    if (expired) return;

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("payment_id", String(order.payment_id));
      form.append("utr", utr.trim());
      if (paidAt) form.append("paid_at", paidAt);
      if (file) form.append("screenshot", file);
      await apiForm("/api/payment/qr/submit", form);
      setSubmitted(true);
      await pollStatus();
    } catch (e) {
      onError(apiErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  function copyUpiId() {
    navigator.clipboard.writeText(order.upi_id).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1_500);
    }).catch(() => {});
  }

  function openUpiUri() {
    window.open(order.upi_uri, "_blank");
  }

  const rejected = status?.qr.rejected_at != null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-900/60 p-4 md:p-8">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-pop md:p-8">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-ink-900">Complete payment with UPI</h2>
            <p className="mt-1 text-sm text-ink-600">
              Pay exactly <strong>₹{order.amount.toLocaleString("en-IN")}</strong>, then send us the transaction ID or a screenshot.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            className="text-ink-400 hover:text-ink-700"
            onClick={onClose}
          >
            <Icon.X size={20} />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-success-200 bg-success-50 p-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 text-success-600"><Icon.Check size={18} /></span>
                <div>
                  <p className="font-semibold text-ink-900">Payment submitted for verification</p>
                  <p className="text-sm text-ink-600">
                    {/* Only name the proof they actually gave — "UTR:" with
                        nothing after it reads like something failed to save. */}
                    {utr.trim() ? <>UTR: <strong>{utr.trim()}</strong>. </> : <>Screenshot received. </>}
                    An admin will verify it against the bank statement and activate your plan.
                  </p>
                </div>
              </div>
            </div>

            {rejected && status?.qr.rejection_reason && (
              <div className="rounded-2xl border border-danger-200 bg-danger-50 p-4">
                <p className="font-semibold text-ink-900">Payment not verified</p>
                <p className="text-sm text-ink-600">{status.qr.rejection_reason}</p>
              </div>
            )}

            <Button variant="outline" className="w-full" onClick={onClose}>
              Close
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="rounded-2xl border border-ink-100 bg-white p-3">
                <img
                  src={order.qr_image_url}
                  alt="UPI QR code"
                  className="h-40 w-40 object-contain"
                />
              </div>
              <div className="flex-1 space-y-3 text-center sm:text-left">
                <div className="font-display text-4xl font-bold text-ink-900">
                  ₹{order.amount.toLocaleString("en-IN")}
                </div>
                <div className="flex items-center justify-center gap-2 rounded-xl border border-ink-200 bg-ink-50 px-3 py-2 sm:justify-start">
                  <span className="font-mono text-sm font-semibold text-ink-900">{order.upi_id}</span>
                  <button
                    type="button"
                    onClick={copyUpiId}
                    className="text-ink-500 hover:text-brand"
                    title="Copy UPI ID"
                  >
                    {copied ? <span className="text-success-600 text-xs">Copied</span> : <Icon.Copy size={16} />}
                  </button>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={openUpiUri}
                >
                  Open UPI app
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-warning-200 bg-warning-50 p-3 text-sm text-ink-700">
              <strong>Instructions:</strong> Scan the QR code or copy the UPI ID, pay exactly ₹{order.amount.toLocaleString("en-IN")}, then give us either the UTR / transaction reference or a screenshot of the payment below.
            </div>

            {expired ? (
              <div className="rounded-2xl border border-danger-200 bg-danger-50 p-4 text-center text-danger-700">
                This payment request has expired. Please go back and try again.
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-ink-200 bg-ink-50 p-3 text-sm text-ink-700">
                  Send us <strong>either one</strong> — the transaction ID or a screenshot of the payment.
                  
                </div>

                <Input
                  label="UTR / Transaction ID"
                  placeholder="e.g. 123456789012"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value)}
                  minLength={6}
                  maxLength={50}
                  disabled={submitting}
                />

                {/* Not an "or else" divider — either field alone is accepted. */}
                <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-ink-400">
                  <span className="h-px flex-1 bg-ink-200" /> or <span className="h-px flex-1 bg-ink-200" />
                </div>

                <div className="field">
                  <label className="label">Payment screenshot</label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    disabled={submitting}
                    className="block w-full text-sm text-ink-600 file:mr-3 file:rounded-xl file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand hover:file:bg-brand-100"
                  />
                  <p className="help">PNG, JPG or WebP, up to 3 MB.</p>
                </div>

                <Input
                  label="Payment date & time"
                  type="datetime-local"
                  value={paidAt}
                  onChange={(e) => setPaidAt(e.target.value)}
                  required
                  disabled={submitting}
                />

                <div className="flex items-center justify-between text-sm text-ink-500">
                  <span>Expires in {minutesLeft} min</span>
                </div>

                {/* Says what is missing rather than leaving a dead button. */}
                {!hasProof && (
                  <p className="text-sm text-ink-500">
                    Enter the transaction ID or attach a screenshot to continue.
                  </p>
                )}

                <Button type="submit" loading={submitting} disabled={!hasProof} className="w-full">
                  Submit payment details
                </Button>
              </>
            )}

            <Button type="button" variant="ghost" className="w-full" onClick={onClose}>
              Cancel
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
