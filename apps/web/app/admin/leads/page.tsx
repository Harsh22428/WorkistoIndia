// Admin — Assisted Hiring leads (Pricing v2 Contact Us submissions).
"use client";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";

const SIDES = ["", "employer", "candidate"] as const;

export default function AdminLeads() {
  const { data } = useQuery({ queryKey: ["admin-leads"], queryFn: () => api("/api/leads/admin") });
  const [side, setSide] = useState("");
  const rows: any[] = data?.leads ?? [];
  const filtered = useMemo(() => rows.filter((l) => !side || l.side === side), [rows, side]);

  return (
    <div className="space-y-3">
      <div className="card flex flex-wrap items-end gap-3">
        <div>
          <div className="label">Side</div>
          <select className="input" value={side} onChange={(e) => setSide(e.target.value)}>
            {SIDES.map((s) => <option key={s} value={s}>{s || "All"}</option>)}
          </select>
        </div>
        <div className="ml-auto text-right">
          <div className="text-xs uppercase text-gray-500">Leads (filtered)</div>
          <div className="text-xl font-bold">{filtered.length}</div>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500">
              <th className="py-1">ID</th><th>Side</th><th>Name</th><th>Company</th><th>Mobile</th><th>Email</th><th>Message</th><th>Status</th><th>Date</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((l: any) => (
              <tr key={l.id} className="border-t align-top">
                <td className="py-2">{l.id}</td>
                <td>{l.side}</td>
                <td className="font-medium">{l.name}</td>
                <td>{l.company ?? "—"}</td>
                <td>{l.mobile}</td>
                <td>{l.email ?? "—"}</td>
                <td className="max-w-xs whitespace-pre-wrap text-gray-600">{l.message ?? "—"}</td>
                <td>{l.status}</td>
                <td>{l.created_at ? new Date(l.created_at).toLocaleString() : ""}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={9} className="py-6 text-center text-gray-500">No leads yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
