// Screen 23 — Interview Scheduling
"use client";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

type App = {
  id: number;
  candidate_id?: number;
  application_status?: string;
  users?: { id?: number; name?: string };
};

export default function Interviews() {
  const { data: jobs } = useQuery({ queryKey: ["emp-jobs-iv"], queryFn: () => api("/api/employer/jobs") });
  const [jobId, setJobId] = useState("");
  const { data: appsData, isFetching: loadingApps } = useQuery({
    enabled: !!jobId,
    queryKey: ["iv-apps", jobId],
    queryFn: () => api(`/api/employer/applications/${jobId}`),
  });

  const [appId, setAppId] = useState("");
  const [date, setDate] = useState("");
  const [mode, setMode] = useState("online");
  const [location, setLocation] = useState("");
  const [link, setLink] = useState("");

  const apps: App[] = appsData?.applications ?? [];
  const selectedApp = apps.find((a) => String(a.id) === appId);
  const candidateId = selectedApp?.candidate_id ?? selectedApp?.users?.id;

  const schedule = useMutation({
    mutationFn: () =>
      api("/api/employer/schedule-interview", {
        method: "POST",
        body: JSON.stringify({
          application_id: Number(appId),
          candidate_id: Number(candidateId),
          date,
          mode,
          location: mode === "offline" ? location : "",
          link: mode === "online" ? link : "",
        }),
      }),
    onSuccess: () => { setAppId(""); setDate(""); setLocation(""); setLink(""); },
  });

  const canSubmit = jobId && appId && candidateId && date && !schedule.isPending;

  return (
    <Card className="max-w-xl">
      <CardHeader title="Schedule an interview" description="Pick a job and an applicant — we'll notify the candidate." />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (canSubmit) schedule.mutate(); }}>
        <label className="block">
          <span className="label">Job</span>
          <select className="select" value={jobId} onChange={(e) => { setJobId(e.target.value); setAppId(""); }}>
            <option value="">Select a job…</option>
            {(jobs?.jobs ?? []).map((j: any) => <option key={j.id} value={j.id}>{j.job_title}</option>)}
          </select>
        </label>

        <label className="block">
          <span className="label">Applicant</span>
          <select className="select" value={appId} onChange={(e) => setAppId(e.target.value)} disabled={!jobId || loadingApps}>
            <option value="">{!jobId ? "Pick a job first" : loadingApps ? "Loading…" : apps.length ? "Select an applicant…" : "No applicants yet"}</option>
            {apps.map((a) => (
              <option key={a.id} value={a.id}>{a.users?.name ?? `Applicant #${a.id}`}{a.application_status ? ` — ${a.application_status}` : ""}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="label">Date &amp; time</span>
          <input className="input" type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>

        <label className="block">
          <span className="label">Mode</span>
          <select className="select" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
            <option value="phone">Phone</option>
          </select>
        </label>

        {mode === "online" && (
          <label className="block">
            <span className="label">Meeting link</span>
            <input className="input" placeholder="https://meet.google.com/…" value={link} onChange={(e) => setLink(e.target.value)} />
          </label>
        )}
        {mode === "offline" && (
          <label className="block">
            <span className="label">Location</span>
            <input className="input" placeholder="Office address" value={location} onChange={(e) => setLocation(e.target.value)} />
          </label>
        )}

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={!canSubmit} loading={schedule.isPending} leftIcon={<Icon.Calendar size={16} />}>
            Schedule interview
          </Button>
          {schedule.isSuccess && <span className="text-sm text-success-600">✓ Scheduled & candidate notified</span>}
          {schedule.isError && <span className="text-sm text-danger-600">{apiErrorMessage(schedule.error)}</span>}
        </div>
      </form>
    </Card>
  );
}
