// Screen 31 — Admin Dashboard
"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Stat } from "@/components/ui/Stat";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

export default function AdminHome() {
  const { data } = useQuery({ queryKey: ["admin-dash"], queryFn: () => api("/api/admin/dashboard") });
  const d: any = data ?? {};

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Stat label="Candidates" value={(d.candidates ?? 0).toLocaleString("en-IN")} icon={<Icon.Users size={16}/>} tone="brand" />
        <Stat label="Employers" value={(d.employers ?? 0).toLocaleString("en-IN")} icon={<Icon.Building size={16}/>} tone="accent" />
        <Stat label="Active jobs" value={(d.active_jobs ?? 0).toLocaleString("en-IN")} icon={<Icon.Briefcase size={16}/>} tone="success" />
        <Stat label="Applications" value={(d.applications ?? 0).toLocaleString("en-IN")} icon={<Icon.Document size={16}/>} tone="warning" />
        <Stat label="Hires" value={(d.hires ?? 0).toLocaleString("en-IN")} icon={<Icon.ShieldCheck size={16}/>} tone="success" />
        <Stat label="Revenue" value={`₹${Number(d.revenue ?? 0).toLocaleString("en-IN")}`} icon={<Icon.Wallet size={16}/>} tone="brand" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Operations queue" description="Items awaiting your action" />
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { l: "Pending employers", v: d.pending_employers ?? 0, h: "/admin/employers", tone: "warning" },
              { l: "Jobs to approve", v: d.pending_jobs ?? 0, h: "/admin/jobs", tone: "brand" },
              { l: "Withdraw requests", v: d.pending_withdrawals ?? 0, h: "/admin/payments", tone: "accent" },
            ].map((t) => (
              <a key={t.l} href={t.h} className="card-hover flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-ink-500">{t.l}</div>
                  <div className="mt-1 font-display text-2xl font-bold">{t.v}</div>
                </div>
                <Icon.ArrowRight className="text-ink-400" />
              </a>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Quick actions" />
          <div className="space-y-2">
            <Button href="/admin/jobs" className="w-full" leftIcon={<Icon.Briefcase size={14}/>}>Moderate jobs</Button>
            <Button href="/admin/services" variant="outline" className="w-full" leftIcon={<Icon.Sparkles size={14}/>}>Edit plans</Button>
            <Button href="/admin/notifications" variant="soft" className="w-full" leftIcon={<Icon.Bell size={14}/>}>Send notification</Button>
            <Button href="/admin/analytics" variant="ghost" className="w-full" leftIcon={<Icon.TrendingUp size={14}/>}>View analytics</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
