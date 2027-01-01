"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { api, apiErrorMessage } from "@/lib/api";

type Report = { id: number; reason: string; created_at: string; recruitment_messages: { application_id: number; body: string } | null };

export default function RecruitmentReports() {
  const cache = useQueryClient();
  const reports = useQuery({ queryKey: ["recruitment-reports"], gcTime: 0, queryFn: () => api<{ reports: Report[] }>("/api/superadmin/recruitment-reports") });
  const review = useMutation({ mutationFn: (id: number) => api(`/api/superadmin/recruitment-reports/${id}/review`, { method: "POST" }), onSuccess: () => cache.invalidateQueries({ queryKey: ["recruitment-reports"] }) });
  return <Card>
    <CardHeader title="Conversation reports" />
    {reports.isPending && <p role="status">Loading reports…</p>}
    {(reports.error || review.error) && <p role="alert" className="text-sm text-danger-600">{apiErrorMessage(reports.error ?? review.error)}</p>}
    {reports.data?.reports.length === 0 && <p>No reports are awaiting review.</p>}
    <ul className="divide-y divide-ink-100">
      {reports.data?.reports.map((item) => <li key={item.id} className="space-y-2 py-3">
        <h2 className="font-semibold">Report {item.id} · {item.reason}</h2>
        {item.recruitment_messages && <><p className="text-sm text-ink-600">Application {item.recruitment_messages.application_id}</p><p className="whitespace-pre-wrap break-words text-sm">{item.recruitment_messages.body}</p></>}
        <Button size="sm" loading={review.isPending && review.variables === item.id} disabled={review.isPending} onClick={() => review.mutate(item.id)}>Mark reviewed</Button>
      </li>)}
    </ul>
  </Card>;
}
