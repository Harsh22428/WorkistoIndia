// Screen 40 — Platform Settings
"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { Icon } from "@/components/ui/Icon";

type JobDef = { key: string; label: string; desc: string };

const OPERATIONAL: JobDef[] = [
  { key: "job_alert", label: "Job Alerts", desc: "Match recent jobs to candidates and notify them." },
  { key: "boost_expiry", label: "Boost Expiry", desc: "Deactivate profile boosts that have expired." },
  { key: "employer_inactivity", label: "Employer Nudge", desc: "Nudge employers inactive for 7+ days." },
  { key: "analytics_daily", label: "Daily Analytics", desc: "Aggregate yesterday's metrics into analytics_daily." },
  { key: "partner_bonus", label: "Partner Bonus", desc: "Apply monthly partner tier bonuses." },
];

const FORENSIC: JobDef[] = [
  { key: "activity_digest", label: "Activity Digest", desc: "Compute the tamper-evident daily hash of activity_log." },
  { key: "activity_partitions", label: "Partition Maintenance", desc: "Create next month's partition, drop ones past retention." },
  { key: "anomaly_alerts", label: "Anomaly Alerts", desc: "Notify super admins of high-severity partner flags." },
];

type RunState = { status: "idle" | "running" | "done" | "error"; message?: string };

function JobRunner({ jobs, title }: { jobs: JobDef[]; title: string }) {
  const [state, setState] = useState<Record<string, RunState>>({});

  async function run(key: string) {
    setState((s) => ({ ...s, [key]: { status: "running" } }));
    try {
      const res = await api(`/api/admin/jobs/run/${key}`, { method: "POST" });
      setState((s) => ({ ...s, [key]: { status: "done", message: summarize(res?.result) } }));
    } catch (e: any) {
      setState((s) => ({ ...s, [key]: { status: "error", message: e?.message || "Failed" } }));
    }
  }

  return (
    <div className="card">
      <div className="mb-3 font-semibold">{title}</div>
      <div className="divide-y">
        {jobs.map((j) => {
          const st = state[j.key] ?? { status: "idle" };
          return (
            <div key={j.key} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="font-medium">{j.label} <code className="ml-1 text-xs text-gray-400">{j.key}</code></div>
                <div className="text-sm text-gray-600">{j.desc}</div>
                {st.status === "done" && <div className="mt-1 text-xs text-green-700">✓ {st.message ?? "Done"}</div>}
                {st.status === "error" && <div className="mt-1 text-xs text-red-600">✕ {st.message}</div>}
              </div>
              <button
                className="btn-outline btn-sm shrink-0"
                disabled={st.status === "running"}
                onClick={() => run(j.key)}
              >
                {st.status === "running" ? "Running…" : "Run now"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function summarize(result: unknown): string {
  if (result == null) return "Done";
  if (typeof result === "object") {
    try {
      const s = JSON.stringify(result);
      return s.length > 120 ? s.slice(0, 117) + "…" : s;
    } catch {
      return "Done";
    }
  }
  return String(result);
}

export default function Settings() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Platform Settings</h1>
        <p className="text-sm text-gray-500">Operate background jobs and review platform configuration.</p>
      </div>

      <JobRunner title="Run background jobs manually" jobs={OPERATIONAL} />
      <JobRunner title="Forensic & integrity jobs" jobs={FORENSIC} />

      <div className="card">
        <div className="mb-2 flex items-center gap-2 font-semibold">
          <Icon.ShieldCheck size={18} /> Configuration
        </div>
        <p className="mb-3 text-sm text-gray-600">
          Secrets (payment keys, SMTP, WhatsApp, push, JWT) are read from server environment variables and are
          intentionally <strong>not editable from this console</strong> — keeping them out of the web tier means a
          compromised admin session can never read or change them. Edit them on the server (<code>.env</code>) and restart the API.
        </p>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <ConfigRow label="Payment gateway" value="Razorpay — RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET" />
          <ConfigRow label="Email" value="SMTP_HOST / SMTP_USER / SMTP_PASS" />
          <ConfigRow label="WhatsApp" value="WHATSAPP_PROVIDER (twilio | wati)" />
          <ConfigRow label="Push" value="FIREBASE_PROJECT_ID / CLIENT_EMAIL / PRIVATE_KEY" />
          <ConfigRow label="Branding / logos" value="Supabase Storage bucket" />
          <ConfigRow label="Webhook signing" value="INTERNAL_WEBHOOK_SECRET / RAZORPAY_WEBHOOK_SECRET" />
        </dl>
      </div>

      <div className="card">
        <div className="font-semibold">Career service plans &amp; pricing</div>
        <p className="text-sm text-gray-600">
          Prices are data-driven. Edit them on the{" "}
          <a className="text-brand-600 underline" href="/admin/services">Career Services</a> screen.
        </p>
      </div>
    </div>
  );
}

function ConfigRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-gray-100 bg-gray-50 px-3 py-2">
      <dt className="text-xs uppercase tracking-wide text-gray-500">{label}</dt>
      <dd className="mt-0.5 font-mono text-xs text-gray-700">{value}</dd>
    </div>
  );
}
