"use client";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";

export default function ActorTrace() {
  const { userId } = useParams<{ userId: string }>();
  const { data } = useQuery({ queryKey: ["sa-trace", userId], queryFn: () => api(`/api/superadmin/trace/${userId}`) });
  const u: any = data?.user ?? {};
  const events: any[] = data?.events ?? [];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">
        Trace: {u.removed ? `removed user #${userId}` : (u.name ?? u.email ?? `user #${userId}`)}
      </h1>

      {!u.removed && (
        <Card>
          <CardHeader title="Actor" />
          <div className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div><span className="text-ink-500">Role</span><div>{u.role}</div></div>
            <div><span className="text-ink-500">Status</span><div>{u.status}</div></div>
            <div><span className="text-ink-500">Email</span><div>{u.email}</div></div>
            <div><span className="text-ink-500">Last login</span><div>{u.last_login_at ? new Date(u.last_login_at).toLocaleString("en-IN") : "never"}</div></div>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title={`Activity (${events.length})`} description="Most recent first" />
        <ol className="relative space-y-3 border-l border-ink-100 pl-4 text-sm">
          {events.map((e: any) => (
            <li key={`${e.id}-${e.created_at}`} className="relative">
              <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-brand-500" />
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs">{e.action}</span>
                <span className="text-xs text-ink-500">{new Date(e.created_at).toLocaleString("en-IN")}</span>
              </div>
              <div className="text-xs text-ink-500">
                {e.method ? `${e.method} ${e.route ?? ""}` : ""}{e.target_type ? ` · ${e.target_type}#${e.target_id ?? "?"}` : ""}{e.status_code ? ` · ${e.status_code}` : ""}
              </div>
            </li>
          ))}
          {events.length === 0 && <li className="text-ink-500">No recorded activity.</li>}
        </ol>
      </Card>
    </div>
  );
}
