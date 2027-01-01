"use client";

import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { RecruitmentThread, type RecruitmentReportReason } from "@workisto/shared";
import { useEffect, useRef, useState } from "react";
import { Button } from "./ui/Button";
import { api, apiErrorMessage } from "@/lib/api";

export function RecruitmentChat({ application }: { application: number }) {
  const path = `/api/recruitment/applications/${application}`;
  const [draft, setDraft] = useState("");
  const [reporting, setReporting] = useState<number>();
  const [reported, setReported] = useState<number>();
  const pending = useRef<{ body: string; request_id: string }>();
  const marked = useRef(0);
  const conversation = useInfiniteQuery({
    queryKey: ["employer-application-chat", application], gcTime: 0, initialPageParam: null as number | null,
    queryFn: async ({ pageParam, signal }) => RecruitmentThread.parse(await api(pageParam ? `${path}?before=${pageParam}` : path, { signal })),
    getNextPageParam: (page) => page.next_before ?? undefined, refetchInterval: 15_000,
  });
  const current = conversation.data?.pages[0];
  const send = useMutation({
    mutationFn: (body: { body: string; request_id: string }) => api(`${path}/messages`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => { setDraft(""); pending.current = undefined; return conversation.refetch(); },
  });
  const block = useMutation({
    mutationFn: (blocked: boolean) => api(`${path}/block`, { method: "PUT", body: JSON.stringify({ blocked }) }),
    onSuccess: () => conversation.refetch(),
  });
  const read = useMutation({ mutationFn: (through: number) => api(`${path}/read`, { method: "PUT", body: JSON.stringify({ through }) }) });
  const report = useMutation({
    mutationFn: ({ message_id, reason }: { message_id: number; reason: RecruitmentReportReason }) => api(`${path}/report`, { method: "POST", body: JSON.stringify({ message_id, reason }) }),
    onSuccess: (_, selection) => { setReporting(undefined); setReported(selection.message_id); },
  });
  const latestUnread = current?.messages.reduce((last, message) => !message.mine && !message.read_at ? message.id : last, 0) ?? 0;
  const markRead = read.mutate;
  useEffect(() => {
    if (latestUnread <= marked.current) return;
    marked.current = latestUnread;
    markRead(latestUnread);
  }, [latestUnread, markRead]);
  if (conversation.isPending) return <p role="status" className="text-sm">Loading messages…</p>;
  if (!current) return <p role="alert" className="text-sm text-danger-600">{apiErrorMessage(conversation.error)}</p>;
  const messages = [...conversation.data!.pages].reverse().flatMap((page) => page.messages);
  const error = send.error ?? report.error ?? block.error ?? conversation.error;
  return <section className="space-y-3 border-t border-ink-100 pt-3">
    <h3 className="font-semibold">Application messages</h3>
    {conversation.hasNextPage && <Button size="sm" variant="outline" loading={conversation.isFetchingNextPage} onClick={() => void conversation.fetchNextPage()}>Load older messages</Button>}
    {messages.length === 0 && <p className="text-sm text-ink-600">No messages yet.</p>}
    <ol className="space-y-2">
      {messages.map((item) => <li key={item.id} className="space-y-1 rounded-xl bg-ink-50 p-3 text-sm">
        <p className="font-semibold">{item.mine ? "You" : "Candidate"}</p>
        <p className="whitespace-pre-wrap break-words">{item.body}</p>
        <p className="text-ink-600">{new Date(item.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}{item.mine && item.read_at ? " · Read" : ""}</p>
        {!item.mine && (reported === item.id ? <p role="status">Report submitted.</p> : reporting === item.id ? <div className="flex flex-wrap gap-2">
          {([ ["harassment", "Harassment"], ["fraud", "Fraud"], ["other", "Other"] ] as const).map(([reason, label]) => <Button key={reason} size="sm" variant="outline" disabled={report.isPending} onClick={() => report.mutate({ message_id: item.id, reason })}>{label}</Button>)}
          <Button size="sm" variant="ghost" onClick={() => setReporting(undefined)}>Cancel</Button>
        </div> : <Button size="sm" variant="ghost" onClick={() => setReporting(item.id)}>Report</Button>)}
      </li>)}
    </ol>
    {current.can_send ? <form className="space-y-2" onSubmit={(event) => {
      event.preventDefault();
      const body = draft.trim();
      if (!body || send.isPending) return;
      if (pending.current?.body !== body) pending.current = { body, request_id: crypto.randomUUID() };
      send.mutate(pending.current);
    }}>
      <label className="block"><span className="label">Message</span><textarea className="input" rows={3} value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={1000} disabled={send.isPending} required /></label>
      <Button type="submit" size="sm" loading={send.isPending}>Send</Button>
    </form> : <p className="text-sm text-ink-600">This conversation is read-only.</p>}
    <Button size="sm" variant="outline" loading={block.isPending} onClick={() => block.mutate(!current.blocked_by_me)}>{current.blocked_by_me ? "Unblock conversation" : "Block conversation"}</Button>
    {error && <p role="alert" className="text-sm text-danger-600">{apiErrorMessage(error)}</p>}
  </section>;
}

export function InternshipInvite({ candidate, jobs }: { candidate: number; jobs: { id: number; job_title: string }[] }) {
  const [posting, setPosting] = useState("");
  const invite = useMutation({ mutationFn: (job_id: number) => api("/api/recruitment/internship-invitations", { method: "POST", body: JSON.stringify({ job_id, candidate_id: candidate }) }) });
  if (!jobs.length) return null;
  return <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); if (posting && !invite.isPending) invite.mutate(Number(posting)); }}>
    <label className="block"><span className="label">Internship listing</span><select className="input" value={posting} required onChange={(event) => { setPosting(event.target.value); invite.reset(); }}>
      <option value="">Select an internship</option>
      {jobs.map((job) => <option key={job.id} value={job.id}>{job.job_title}</option>)}
    </select></label>
    <Button type="submit" size="sm" variant="outline" loading={invite.isPending} disabled={invite.isSuccess}>Invite for internship</Button>
    {invite.isSuccess && <p role="status" className="text-sm text-success-700">Invitation sent.</p>}
    {invite.error && <p role="alert" className="text-sm text-danger-600">{apiErrorMessage(invite.error)}</p>}
  </form>;
}
