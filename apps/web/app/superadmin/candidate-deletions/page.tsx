"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { api, apiErrorMessage } from "@/lib/api";

const statuses = { queued: "Queued", processing: "Processing", completed: "Completed" };
type Status = keyof typeof statuses;
type DeletionRequest = { receipt: string; candidate_id: number | null; requested_at: string; reviewed_at: string | null; reviewed_by: number | null; completed_at: string | null; policy_reference: string | null; evidence_reference: string | null };
const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export default function CandidateDeletions() {
  const [filter, setFilter] = useState<Status>("queued");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string>();
  const [evidence, setEvidence] = useState("");
  const cache = useQueryClient();
  const list = useQuery({
    queryKey: ["candidate-deletions", filter, page],
    queryFn: () => api<{ requests: DeletionRequest[]; has_more: boolean; erasure_ready: boolean }>(`/api/superadmin/candidate-deletions?status=${filter}&page=${page}`),
  });
  const review = useMutation({
    mutationFn: (reference: string) => api("/api/superadmin/candidate-deletions/start-review", { method: "POST", body: JSON.stringify({ reference }) }),
    onSettled: () => cache.invalidateQueries({ queryKey: ["candidate-deletions"] }),
  });
  const complete = useMutation({
    mutationFn: (reference: string) => api("/api/superadmin/candidate-deletions/complete", { method: "POST", body: JSON.stringify({ reference, evidence: evidence.trim() }) }),
    onSuccess: () => { setSelected(undefined); setEvidence(""); },
    onSettled: () => cache.invalidateQueries({ queryKey: ["candidate-deletions"] }),
  });

  return <Card>
    <CardHeader title="Candidate deletion requests" />
    <label className="block max-w-xs">
      <span className="label">Status</span>
      <select className="input" value={filter} onChange={(event) => { setFilter(event.target.value as Status); setPage(1); review.reset(); }}>
        {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    {(list.error || review.error || complete.error) && <p role="alert" className="mt-3 text-sm text-danger-600">{apiErrorMessage(list.error ?? review.error ?? complete.error)}</p>}
    {filter === "processing" && list.data && !list.data.erasure_ready && <p className="mt-3 text-sm text-ink-600">An approved erasure policy is required to complete requests.</p>}
    {list.isPending && <p role="status" className="mt-3 text-sm text-ink-600">Loading requests…</p>}
    {list.data?.requests.length === 0 && <p className="mt-3 text-sm text-ink-600">No requests on this page.</p>}
    <ul className="mt-3 divide-y divide-ink-100">
      {list.data?.requests.map((item) => <li key={item.receipt} className="space-y-2 py-3">
        <h2 className="font-semibold">{item.candidate_id == null ? "Deletion request" : `Candidate ${item.candidate_id}`}</h2>
        <p className="break-all text-sm text-ink-700">{item.receipt}</p>
        <p className="text-sm text-ink-600">Received {date.format(new Date(item.requested_at))}</p>
        {item.reviewed_at && <p className="text-sm text-ink-600">Review started {date.format(new Date(item.reviewed_at))}{item.reviewed_by && ` by admin ${item.reviewed_by}`}</p>}
        {item.completed_at && <p className="text-sm text-ink-600">Completed {date.format(new Date(item.completed_at))}</p>}
        {item.policy_reference && <p className="text-sm text-ink-600">Policy {item.policy_reference} · Evidence {item.evidence_reference}</p>}
        {filter === "queued" && <Button size="sm" loading={review.isPending && review.variables === item.receipt} disabled={review.isPending} onClick={() => review.mutate(item.receipt)}>Start review</Button>}
        {filter === "processing" && list.data?.erasure_ready && selected !== item.receipt && <Button size="sm" variant="outline" disabled={complete.isPending} onClick={() => { setSelected(item.receipt); setEvidence(""); }}>Review erasure confirmation</Button>}
        {filter === "processing" && selected === item.receipt && <form className="space-y-2" onSubmit={(event) => {
          event.preventDefault();
          if (!complete.isPending && window.confirm("Proceed with irreversible erasure under the configured policy?")) complete.mutate(item.receipt);
        }}>
          <p className="text-sm text-ink-600">Record the approved evidence for retention, legacy files, and provider cleanup.</p>
          <label className="block"><span className="label">Erasure evidence reference</span><input className="input" value={evidence} onChange={(event) => setEvidence(event.target.value)} pattern="[a-zA-Z0-9_.-]+" minLength={4} maxLength={80} required /></label>
          <Button size="sm" type="submit" loading={complete.isPending}>Complete erasure</Button>
          <Button size="sm" variant="ghost" disabled={complete.isPending} onClick={() => setSelected(undefined)}>Cancel</Button>
        </form>}
      </li>)}
    </ul>
    {(page > 1 || list.data?.has_more) && <div className="mt-4 flex gap-2">
      <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
      <Button variant="outline" size="sm" disabled={!list.data?.has_more} onClick={() => setPage(page + 1)}>Next</Button>
    </div>}
  </Card>;
}
