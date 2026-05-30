// Screen 14 — Notifications
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function Notifications() {
  const { data, refetch } = useQuery({ queryKey: ["notifs"], queryFn: () => api("/api/notifications") });
  const markRead = useMutation({ mutationFn: () => api("/api/notifications/read", { method: "PUT", body: JSON.stringify({}) }), onSuccess: () => refetch() });
  return (
    <div className="card">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-xl font-bold">Notifications</h1>
        <button className="btn-outline" onClick={() => markRead.mutate()}>Mark all read</button>
      </div>
      <ul className="divide-y">
        {(data?.notifications ?? []).map((n: any) => (
          <li key={n.id} className={`py-3 ${n.status === "unread" ? "bg-blue-50/50" : ""}`}>
            <div className="text-sm font-semibold">{n.title}</div>
            <div className="text-sm text-gray-700">{n.message}</div>
            <div className="text-xs text-gray-400">{new Date(n.created_at).toLocaleString()}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}
