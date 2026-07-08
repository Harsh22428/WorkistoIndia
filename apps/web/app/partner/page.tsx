// Screen 26 — Partner Dashboard
"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Stat } from "@/components/ui/Stat";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

export default function PartnerHome() {
  const { data } = useQuery({ queryKey: ["partner-dash"], queryFn: () => api("/api/partner/dashboard") });
  const d: any = data ?? {};
  const [copied, setCopied] = useState(false);
  const refUrl = typeof window !== "undefined" && d.referral_code ? `${window.location.origin}/register?ref=${d.referral_code}` : "";

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Candidates" value={d.candidates_registered ?? 0} icon={<Icon.Users size={16}/>} tone="brand" />
        <Stat label="Employers" value={d.employers_added ?? 0} icon={<Icon.Building size={16}/>} tone="accent" />
        <Stat label="Placements" value={d.placements ?? 0} icon={<Icon.ShieldCheck size={16}/>} tone="success" />
        <Stat label="Points earned" value={(d.commission_earned ?? 0).toLocaleString("en-IN")} icon={<Icon.Sparkles size={16}/>} tone="success" />
        <Stat label="Points pending" value={(d.pending_balance ?? 0).toLocaleString("en-IN")} icon={<Icon.Coins size={16}/>} tone="warning" />
      </div>

      {/* Referral */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Your referral link" description="Share this URL — every signup tied to your code earns you points." />
          <div className="flex flex-col gap-2 sm:flex-row">
            <input value={refUrl} readOnly className="input flex-1 font-mono text-sm" />
            <Button onClick={() => { navigator.clipboard.writeText(refUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); }} leftIcon={<Icon.Check size={14} />}>
              {copied ? "Copied" : "Copy link"}
            </Button>
          </div>
          <div className="mt-3 text-sm text-ink-500">Referral code: <span className="font-display text-ink-900">{d.referral_code ?? "—"}</span></div>
        </Card>

        <Card>
          <CardHeader title="Quick actions" />
          <div className="space-y-2">
            <Button href="/partner/register-candidate" className="w-full" leftIcon={<Icon.Users size={14}/>}>Register a candidate</Button>
            {d.role === "bd_partner" && (
              <Button href="/partner/add-employer" variant="outline" className="w-full" leftIcon={<Icon.Building size={14}/>}>Add an employer lead</Button>
            )}
            <Button href="/partner/withdraw" variant="soft" className="w-full" leftIcon={<Icon.Wallet size={14}/>}>Withdraw earnings</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
