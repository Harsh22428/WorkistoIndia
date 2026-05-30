// Screen 36 — Payments
"use client";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";

const STATUSES = ["", "success", "pending", "failed"] as const;

export default function AdminPayments() {
  const { data } = useQuery({ queryKey: ["admin-pay"], queryFn: () => api("/api/admin/payments") });
  const [status, setStatus] = useState<string>("");
  const [type, setType] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const rows: any[] = data?.payments ?? [];
  const types = useMemo(() => Array.from(new Set(rows.map((r) => r.payment_type))).sort(), [rows]);
  const filtered = useMemo(() => {
    return rows.filter((p) => {
      if (status && p.payment_status !== status) return false;
      if (type && p.payment_type !== type) return false;
      const created = p.created_at ? new Date(p.created_at) : null;
      if (from && created && created < new Date(from)) return false;
      if (to && created && created > new Date(`${to}T23:59:59`)) return false;
      return true;
    });
  }, [rows, status, type, from, to]);

  const total = filtered
    .filter((p) => p.payment_status === "success")
    .reduce((s: number, p: any) => s + Number(p.amount), 0);

  function exportCsv() {
    const header = ["id", "user_email", "payment_type", "amount", "currency", "status", "gateway_id", "created_at"];
    const lines = [
      header.join(","),
      ...filtered.map((p: any) =>
        [
          p.id,
          csv(p.users?.email ?? ""),
          p.payment_type,
          p.amount,
          p.currency ?? "INR",
          p.payment_status,
          csv(p.payment_gateway_id ?? ""),
          p.created_at,
        ].join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `payments_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3">
      <div className="card grid gap-3 md:grid-cols-6">
        <div>
          <div className="label">Status</div>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => <option key={s} value={s}>{s || "All"}</option>)}
          </select>
        </div>
        <div>
          <div className="label">Type</div>
          <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All</option>
            {types.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <div className="label">From</div>
          <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <div className="label">To</div>
          <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="flex items-end">
          <button className="btn-primary w-full" onClick={exportCsv}>Export CSV</button>
        </div>
        <div className="flex flex-col justify-end text-right">
          <div className="text-xs uppercase text-gray-500">Revenue (filtered)</div>
          <div className="text-xl font-bold">₹{total.toLocaleString("en-IN")}</div>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500">
              <th className="py-1">ID</th><th>User</th><th>Type</th><th>Amount</th><th>Status</th><th>Date</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p: any) => (
              <tr key={p.id} className="border-t">
                <td className="py-2">{p.id}</td>
                <td>{p.users?.email}</td>
                <td>{p.payment_type}</td>
                <td>₹{Number(p.amount).toLocaleString("en-IN")}</td>
                <td>
                  <span className={`rounded px-2 py-0.5 text-xs ${statusClass(p.payment_status)}`}>
                    {p.payment_status}
                  </span>
                </td>
                <td>{p.created_at ? new Date(p.created_at).toLocaleString() : ""}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={6} className="py-6 text-center text-gray-500">No payments match these filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function csv(s: string) {
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
function statusClass(s: string) {
  if (s === "success") return "bg-green-100 text-green-800";
  if (s === "failed") return "bg-red-100 text-red-800";
  return "bg-yellow-100 text-yellow-800";
}
