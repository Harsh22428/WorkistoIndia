// Screen 29 — Partner Commissions
"use client";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";

const EVENTS = ["", "candidate_registration", "verified_profile", "placement", "employer_package", "referral"];
const STATUSES = ["", "pending", "paid"];

export default function Commissions() {
  const { data } = useQuery({ queryKey: ["comm"], queryFn: () => api("/api/partner/commissions") });
  const [event, setEvent] = useState("");
  const [status, setStatus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const rows: any[] = data?.commissions ?? [];
  const filtered = useMemo(() => rows.filter((c) => {
    if (event && c.event_type !== event) return false;
    if (status && c.status !== status) return false;
    const d = c.created_at ? new Date(c.created_at) : null;
    if (from && d && d < new Date(from)) return false;
    if (to && d && d > new Date(`${to}T23:59:59`)) return false;
    return true;
  }), [rows, event, status, from, to]);

  const total = filtered.reduce((s, c) => s + Number(c.amount ?? 0), 0);
  const pending = filtered.filter((c) => c.status === "pending").reduce((s, c) => s + Number(c.amount ?? 0), 0);
  const paid = filtered.filter((c) => c.status === "paid").reduce((s, c) => s + Number(c.amount ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-3">
        <Stat label="Total earned (filtered)" value={`₹${total.toLocaleString("en-IN")}`} />
        <Stat label="Paid" value={`₹${paid.toLocaleString("en-IN")}`} />
        <Stat label="Pending" value={`₹${pending.toLocaleString("en-IN")}`} />
      </div>

      <div className="card grid gap-3 md:grid-cols-5">
        <div>
          <div className="label">Event</div>
          <select className="input" value={event} onChange={(e) => setEvent(e.target.value)}>
            {EVENTS.map((v) => <option key={v} value={v}>{v || "All events"}</option>)}
          </select>
        </div>
        <div>
          <div className="label">Status</div>
          <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((v) => <option key={v} value={v}>{v || "All statuses"}</option>)}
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
          <button className="btn-outline w-full" onClick={() => { setEvent(""); setStatus(""); setFrom(""); setTo(""); }}>
            Reset
          </button>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <h1 className="mb-3 text-xl font-bold">Commission History</h1>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500">
              <th>Event</th><th>Reference</th><th>Amount</th><th>Status</th><th>Date</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((c: any) => (
              <tr key={c.id} className="border-t">
                <td className="py-2">{c.event_type}</td>
                <td>{c.reference_id ?? "—"}</td>
                <td>₹{Number(c.amount).toLocaleString("en-IN")}</td>
                <td>
                  <span className={`rounded px-2 py-0.5 text-xs ${c.status === "paid" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>
                    {c.status}
                  </span>
                </td>
                <td>{c.created_at ? new Date(c.created_at).toLocaleDateString() : ""}</td>
              </tr>
            ))}
            {!filtered.length && <tr><td colSpan={5} className="py-4 text-center text-gray-500">No matching commissions.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="card"><div className="text-xs uppercase text-gray-500">{label}</div><div className="mt-1 text-xl font-bold">{value}</div></div>;
}
