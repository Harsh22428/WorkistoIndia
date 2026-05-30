// Screen 39 — Notification Control
"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMemo, useState } from "react";

const TEMPLATES = [
  { key: "job_match", label: "Job match" },
  { key: "app_viewed", label: "Application viewed" },
  { key: "app_shortlisted", label: "Shortlisted" },
  { key: "app_interview", label: "Interview scheduled" },
  { key: "app_hired", label: "Hired" },
  { key: "app_rejected", label: "Rejected" },
  { key: "boost_upsell", label: "Boost upsell" },
  { key: "employer_inactive", label: "Employer reactivation" },
] as const;

export default function AdminNotif() {
  const users = useQuery({ queryKey: ["admin-users-list"], queryFn: () => api("/api/admin/users") });
  const [role, setRole] = useState<"all" | "candidate" | "employer">("all");
  const [selected, setSelected] = useState<number[]>([]);
  const [templateKey, setTemplateKey] = useState("job_match");
  const [dataJson, setDataJson] = useState('{"job_title":"","company":""}');
  const [jsonErr, setJsonErr] = useState("");

  const candidates = useMemo(() => {
    const rows = users.data?.users ?? [];
    return rows.filter((u: any) => role === "all" || u.role === role);
  }, [users.data, role]);

  const send = useMutation({
    mutationFn: async () => {
      let payload: any;
      try { payload = JSON.parse(dataJson || "{}"); }
      catch { setJsonErr("Invalid JSON"); throw new Error("invalid_json"); }
      setJsonErr("");
      for (const id of selected) {
        await api("/api/notifications/send", {
          method: "POST",
          body: JSON.stringify({ user_id: id, template_key: templateKey, data: payload }),
        });
      }
    },
  });

  function toggle(id: number) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }
  function toggleAll() {
    const ids = candidates.map((u: any) => u.id);
    setSelected((s) => (s.length === ids.length ? [] : ids));
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="card space-y-3">
        <h1 className="text-xl font-bold">Send Notification</h1>

        <div>
          <div className="label">Template</div>
          <select className="input" value={templateKey} onChange={(e) => setTemplateKey(e.target.value)}>
            {TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.label} — {t.key}</option>)}
          </select>
        </div>

        <div>
          <div className="label">Template data (JSON)</div>
          <textarea
            className="input font-mono text-xs"
            rows={5}
            value={dataJson}
            onChange={(e) => setDataJson(e.target.value)}
          />
          {jsonErr && <div className="text-xs text-red-600">{jsonErr}</div>}
        </div>

        <button
          className="btn-primary w-full disabled:opacity-50"
          disabled={!selected.length || send.isPending}
          onClick={() => send.mutate()}
        >
          {send.isPending ? "Sending…" : `Send to ${selected.length} user${selected.length === 1 ? "" : "s"}`}
        </button>
        {send.isSuccess && <div className="text-sm text-green-700">Sent.</div>}
        {send.isError && jsonErr === "" && <div className="text-sm text-red-600">Send failed.</div>}
      </div>

      <div className="card space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-semibold">Recipients</div>
          <select className="input max-w-[160px]" value={role} onChange={(e) => setRole(e.target.value as any)}>
            <option value="all">All roles</option>
            <option value="candidate">Candidates</option>
            <option value="employer">Employers</option>
          </select>
        </div>
        <div className="max-h-[400px] overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="py-1">
                  <input
                    type="checkbox"
                    checked={!!candidates.length && selected.length === candidates.length}
                    onChange={toggleAll}
                  />
                </th>
                <th>Name</th><th>Email</th><th>Role</th>
              </tr>
            </thead>
            <tbody>
              {candidates.map((u: any) => (
                <tr key={u.id} className="border-t">
                  <td className="py-1">
                    <input type="checkbox" checked={selected.includes(u.id)} onChange={() => toggle(u.id)} />
                  </td>
                  <td>{u.name}</td>
                  <td className="text-gray-600">{u.email}</td>
                  <td>{u.role}</td>
                </tr>
              ))}
              {!candidates.length && <tr><td colSpan={4} className="py-4 text-center text-gray-500">No users.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
