// Screen 14 — Notifications
"use client";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";

type Notif = {
  id: number;
  title?: string;
  message?: string;
  status?: string;
  type?: string;
  created_at?: string;
};

function iconFor(type?: string) {
  if (type?.includes("interview")) return <Icon.Calendar size={16} />;
  if (type?.includes("payment") || type?.includes("commission")) return <Icon.Wallet size={16} />;
  if (type?.includes("application") || type?.includes("shortlist")) return <Icon.Document size={16} />;
  if (type?.includes("job") || type?.includes("match")) return <Icon.Briefcase size={16} />;
  return <Icon.Bell size={16} />;
}

function timeAgo(iso?: string) {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function Notifications() {
  const { data, isLoading, refetch } = useQuery({ queryKey: ["notifs"], queryFn: () => api("/api/notifications") });
  const markAll = useMutation({
    mutationFn: () => api("/api/notifications/read", { method: "PUT", body: JSON.stringify({}) }),
    onSuccess: () => refetch(),
  });
  const markOne = useMutation({
    mutationFn: (id: number) => api("/api/notifications/read", { method: "PUT", body: JSON.stringify({ ids: [id] }) }),
    onSuccess: () => refetch(),
  });

  const notifs: Notif[] = data?.notifications ?? [];
  const unread = notifs.filter((n) => n.status === "unread").length;

  return (
    <Card>
      <CardHeader
        title="Notifications"
        description={unread > 0 ? `${unread} unread` : "You're all caught up"}
        action={
          <Button size="sm" variant="outline" onClick={() => markAll.mutate()} loading={markAll.isPending} disabled={unread === 0}>
            Mark all read
          </Button>
        }
      />

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
      ) : notifs.length === 0 ? (
        <EmptyState
          icon={<Icon.Bell />}
          title="No notifications yet"
          description="Job matches, application updates, and interview invites will show up here."
        />
      ) : (
        <ul className="divide-y divide-ink-100">
          {notifs.map((n) => {
            const isUnread = n.status === "unread";
            return (
              <li
                key={n.id}
                className={`flex items-start gap-3 px-1 py-3 ${isUnread ? "bg-brand-50/40" : ""}`}
              >
                <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${isUnread ? "bg-brand-100 text-brand-700" : "bg-ink-100 text-ink-500"}`}>
                  {iconFor(n.type)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-ink-900">{n.title}</span>
                    {isUnread && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-label="unread" />}
                  </div>
                  <p className="text-sm text-ink-600">{n.message}</p>
                  <div className="mt-1 flex items-center gap-3 text-xs text-ink-400">
                    <span>{timeAgo(n.created_at)}</span>
                    {isUnread && (
                      <button className="link" onClick={() => markOne.mutate(n.id)} disabled={markOne.isPending}>
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
