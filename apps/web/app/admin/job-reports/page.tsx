"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { api, apiErrorMessage } from "@/lib/api";

const statuses = ["open", "reviewing", "resolved"] as const;
type Status = typeof statuses[number];
type Report = { id: number; job_id: number | null; reason: string; details: string | null; status: Status; created_at: string; jobs: { job_title: string } | null };
const reasons: Record<string, string> = {
  fee_request: "Asked for money", false_listing: "Misleading listing", unsafe_contact: "Unsafe contact", discrimination: "Discrimination", other: "Other",
};

export default function JobReports() {
  const [status, setStatus] = useState<Status>("open");
  const cache = useQueryClient();
  const reports = useQuery({ queryKey: ["admin-job-reports", status], queryFn: () => api<{ reports: Report[] }>(`/api/admin/job-reports?status=${status}`) });
  const update = useMutation({
    mutationFn: ({ id, next }: { id: number; next: Status }) => api(`/api/admin/job-reports/${id}`, { method: "PATCH", body: JSON.stringify({ status: next }) }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["admin-job-reports"] }),
  });
  return (
    <Card>
      <CardHeader title="Candidate job reports" action={<Button href="/admin/jobs" variant="outline">Job moderation</Button>} />
      <label className="block max-w-xs">
        <span className="label">Status</span>
        <select className="input" value={status} onChange={(event) => setStatus(event.target.value as Status)}>
          {statuses.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </label>
      {(reports.error || update.error) && <p role="alert" className="mt-3 text-sm text-danger-600">{apiErrorMessage(reports.error ?? update.error)}</p>}
      {reports.isLoading && <p className="mt-3 text-sm text-ink-600">Loading reports…</p>}
      {reports.data?.reports.length === 0 && <p className="mt-3 text-sm text-ink-600">No reports in this status.</p>}
      <div className="mt-4 divide-y divide-ink-100">
        {reports.data?.reports.map((item) => (
          <article key={item.id} className="space-y-2 py-3">
            <h3 className="font-semibold">{item.jobs?.job_title ?? "Listing unavailable"} · Report {item.id}</h3>
            <p className="text-sm text-ink-600">{reasons[item.reason] ?? item.reason} · {new Date(item.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
            {item.details && <p className="whitespace-pre-wrap break-words text-sm">{item.details}</p>}
            <div className="flex flex-wrap gap-2">
              {item.job_id && <Button href={`/jobs/${item.job_id}`} variant="outline" size="sm">Open listing</Button>}
              {status !== "resolved" && <Button size="sm" loading={update.isPending} onClick={() => update.mutate({ id: item.id, next: status === "open" ? "reviewing" : "resolved" })}>{status === "open" ? "Start review" : "Resolve"}</Button>}
            </div>
          </article>
        ))}
      </div>
    </Card>
  );
}
