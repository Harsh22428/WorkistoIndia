// Screen 14 — Notifications
"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, Skeleton } from "@/components/ui/Section";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";

type Notif = {
  id: number;
  title?: string;
  message?: string;
  status?: string;
  type?: string;
  notification_type?: string;
  meta?: Record<string, any> | null;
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

function fullTime(iso?: string) {
  if (!iso) return "";
  try { return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }); }
  catch { return ""; }
}

const looksLikePhone = (v: any) => typeof v === "string" && /^[+\d][\d\s-]{6,}$/.test(v.trim());
const looksLikeUrl = (v: any) => typeof v === "string" && /^https?:\/\//i.test(v.trim());

// Detail rows derived from a notification's `meta` (templated notifications
// store the full render data there). Only known, useful fields are surfaced.
function metaRows(m: Record<string, any>) {
  const rows: { label: string; value: string }[] = [];
  if (m.date) rows.push({ label: "Date & time", value: String(m.date) });
  if (m.mode_label || m.mode) rows.push({ label: "Mode", value: String(m.mode_label ?? m.mode) });
  if (m.location) rows.push({ label: "Location / venue", value: String(m.location) });
  if (m.company) rows.push({ label: "Company", value: String(m.company) });
  if (m.job_title) rows.push({ label: "Role", value: String(m.job_title) });
  return rows;
}

function NotifDetail({ n }: { n: Notif }) {
  const m = n.meta ?? {};
  const rows = metaRows(m);
  const jobId = m.job_id ?? m.jobId;
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
          {iconFor(n.type ?? n.notification_type)}
        </span>
        <div className="min-w-0">
          <div className="font-display text-lg font-bold text-ink-900">{n.title}</div>
          <div className="text-xs text-ink-400">{fullTime(n.created_at)}</div>
        </div>
      </div>

      {n.message && <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-700">{n.message}</p>}

      {rows.length > 0 && (
        <div className="divide-y divide-ink-100 rounded-2xl border border-ink-100">
          {rows.map((r) => (
            <div key={r.label} className="flex items-start justify-between gap-4 px-4 py-3">
              <span className="text-xs font-medium uppercase tracking-wide text-ink-500">{r.label}</span>
              <span className="text-right text-sm font-semibold text-ink-800">{r.value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Primary actions pulled out of meta */}
      <div className="space-y-2">
        {looksLikeUrl(m.link) && (
          <a href={m.link} target="_blank" rel="noreferrer" className="block">
            <Button className="w-full" leftIcon={<Icon.ArrowRight size={16} />}>Join interview</Button>
          </a>
        )}
        {looksLikePhone(m.employer_phone) && (
          <a href={`tel:${String(m.employer_phone).replace(/\s/g, "")}`} className="block">
            <Button variant="outline" className="w-full" leftIcon={<Icon.Phone size={16} />}>Call employer ({m.employer_phone})</Button>
          </a>
        )}
        {jobId && (
          <Link href={`/jobs/${jobId}`} className="block">
            <Button variant="outline" className="w-full" leftIcon={<Icon.Briefcase size={16} />}>View job</Button>
          </Link>
        )}
      </div>

      {/* A non-clickable contact line when the phone is present but not dialable. */}
      {m.employer_phone && !looksLikePhone(m.employer_phone) && (
        <p className="text-xs text-ink-500">Employer contact: {String(m.employer_phone)}</p>
      )}
    </div>
  );
}

export default function Notifications() {
  const { data, isLoading, refetch } = useQuery({ queryKey: ["notifs"], queryFn: () => api("/api/notifications") });
  const [selected, setSelected] = useState<Notif | null>(null);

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

  function open(n: Notif) {
    setSelected(n);
    if (n.status === "unread") markOne.mutate(n.id);
  }

  return (
    <>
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
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => open(n)}
                    className={`flex w-full items-start gap-3 px-1 py-3 text-left transition-colors hover:bg-ink-50 ${isUnread ? "bg-brand-50/40" : ""}`}
                  >
                    <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${isUnread ? "bg-brand-100 text-brand-700" : "bg-ink-100 text-ink-500"}`}>
                      {iconFor(n.type ?? n.notification_type)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-ink-900">{n.title}</span>
                        {isUnread && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-label="unread" />}
                      </div>
                      <p className="line-clamp-2 text-sm text-ink-600">{n.message}</p>
                      <div className="mt-1 text-xs text-ink-400">{timeAgo(n.created_at)}</div>
                    </div>
                    <Icon.ChevronRight size={16} className="mt-2 shrink-0 text-ink-300" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Drawer open={!!selected} onClose={() => setSelected(null)} title="Notification" widthClass="max-w-md">
        {selected && <NotifDetail n={selected} />}
      </Drawer>
    </>
  );
}
