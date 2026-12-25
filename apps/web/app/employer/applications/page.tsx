// Screen 20 — Applications Management
"use client";
import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { RecruitmentFeatures } from "@workisto/shared";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/Section";
import { InternshipInvite, RecruitmentChat } from "@/components/RecruitmentChat";

const TONE: Record<string, "brand" | "warning" | "success" | "danger" | "accent" | "muted"> = {
  applied: "brand", viewed: "warning", shortlisted: "success", rejected: "danger", hired: "accent",
};
const TABS = [
  { v: "all", l: "All" }, { v: "applied", l: "Applied" }, { v: "viewed", l: "Viewed" }, { v: "shortlisted", l: "Shortlisted" }, { v: "hired", l: "Hired" }, { v: "rejected", l: "Rejected" },
];

export default function EmpApps() {
  const jobId = useSearchParams().get("job_id");
  const { data: jobs } = useQuery({ queryKey: ["emp-jobs-sel"], queryFn: () => api("/api/employer/jobs") });
  const { data: features } = useQuery({ queryKey: ["employer-recruitment-features"], queryFn: async () => RecruitmentFeatures.parse(await api("/api/recruitment/features")) });
  const [selected, setSelected] = useState(jobId ?? "");
  const [tab, setTab] = useState("all");
  const [expanded, setExpanded] = useState<number | null>(null);
  const [chat, setChat] = useState<number | null>(null);
  const { data, refetch } = useQuery({ enabled: !!selected, queryKey: ["emp-apps", selected], queryFn: () => api(`/api/employer/applications/${selected}`) });
  const act = useMutation({ mutationFn: ({ p, id }: any) => api(`/api/employer/${p}`, { method: "POST", body: JSON.stringify({ application_id: id }) }), onSuccess: () => refetch() });
  // Unlock a candidate's phone/email (charges quota or 1 credit, server-side).
  const unlock = useMutation({
    mutationFn: (candidate_id: number) => api("/api/employer/unlock-contact", { method: "POST", body: JSON.stringify({ candidate_id }) }),
    onSuccess: () => refetch(),
  });
  // Download CV (requires unlock first; charges CV quota or 2 credits).
  const downloadCv = useMutation({
    mutationFn: (candidate_id: number) => api("/api/employer/download-cv", { method: "POST", body: JSON.stringify({ candidate_id }) }),
    onSuccess: (res: any) => { if (res?.url) window.open(res.url, "_blank"); },
  });

  const apps = data?.applications ?? [];
  const internships = (jobs?.jobs ?? []).filter((job: { job_type: string; status: string; hidden_by_plan: boolean }) => job.job_type === "internship" && job.status === "active" && !job.hidden_by_plan);
  const filtered = useMemo(() => tab === "all" ? apps : apps.filter((a: any) => a.application_status === tab), [apps, tab]);
  const counts = useMemo(() => apps.reduce((m: any, a: any) => ((m[a.application_status] = (m[a.application_status] ?? 0) + 1), m), {} as Record<string, number>), [apps]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Applications" description="Review applicants and move them through the funnel." />
        <div className="flex flex-wrap gap-3">
          <select className="select max-w-sm flex-1" value={selected} onChange={(e) => setSelected(e.target.value)}>
            <option value="">Select a job…</option>
            {(jobs?.jobs ?? []).map((j: any) => <option key={j.id} value={j.id}>{j.job_title}</option>)}
          </select>
        </div>
      </Card>

      {!selected ? (
        <EmptyState icon={<Icon.Briefcase />} title="Pick a job to start" description="Select one of your jobs above to see applicants." />
      ) : (
        <Card>
          <div className="mb-4 flex flex-wrap gap-2">
            {TABS.map((t) => {
              const n = t.v === "all" ? apps.length : counts[t.v] ?? 0;
              const active = tab === t.v;
              return (
                <button key={t.v} onClick={() => setTab(t.v)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${active ? "bg-brand text-white" : "bg-ink-100 text-ink-700 hover:bg-ink-200"}`}>
                  {t.l}
                  <span className={`rounded-full px-1.5 ${active ? "bg-white/20" : "bg-white"}`}>{n}</span>
                </button>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={<Icon.Users />} title="No applicants in this stage" description="Try a different filter or share the job link more widely." />
          ) : (
            <div className="grid gap-3">
              {filtered.map((a: any) => (
                <div key={a.id} className="flex flex-col gap-3 rounded-2xl border border-ink-100 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 font-bold text-brand-700">{(a.users?.name ?? "?")[0].toUpperCase()}</div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate font-semibold text-ink-900">{a.users?.name ?? "Candidate"}</span>
                          {a.priority && <Badge tone="warning">Priority</Badge>}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-ink-500">
                          <span className="truncate">{a.users?.email ?? "—"}</span>
                          {a.unlocked && a.users?.mobile && <span className="truncate">· {a.users.mobile}</span>}
                          {!a.unlocked && <Badge tone="muted">Locked</Badge>}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={TONE[a.application_status] ?? "muted"}>{a.application_status}</Badge>
                      <Button size="sm" variant="outline" onClick={() => {
                        const opening = expanded !== a.id;
                        setExpanded(opening ? a.id : null);
                        if (opening) act.mutate({ p: `applications/${a.id}/viewed`, id: a.id });
                      }}>{expanded === a.id ? "Hide details" : "View details"}</Button>
                      {features?.chat && a.application_status !== "applied" && a.application_status !== "viewed" && <Button size="sm" variant="outline" onClick={() => setChat(chat === a.id ? null : a.id)}>{chat === a.id ? "Hide messages" : "Messages"}</Button>}
                      <Button size="sm" variant="outline" onClick={() => act.mutate({ p: "shortlist", id: a.id })} leftIcon={<Icon.Check size={12}/>}>Shortlist</Button>
                      <Button size="sm" variant="ghost" onClick={() => act.mutate({ p: "reject", id: a.id })} leftIcon={<Icon.X size={12}/>}>Reject</Button>
                      <Button size="sm" onClick={() => act.mutate({ p: "hire", id: a.id })} leftIcon={<Icon.Sparkles size={12}/>}>Hire</Button>
                    </div>
                  </div>
                  {expanded === a.id && (
                    <div className="space-y-1 text-sm text-ink-600">
                      {a.profile?.current_location && <p>{a.profile.current_location}</p>}
                      {a.profile?.education && <p>{a.profile.education}</p>}
                      {a.profile?.experience_years != null && <p>{a.profile.experience_years} years of experience</p>}
                      {a.profile?.skills?.length > 0 && <p>{a.profile.skills.join(", ")}</p>}
                      {!!a.screening_responses?.length && <dl className="mt-2 space-y-2">
                        {a.screening_responses.map((item: { question_id: string; prompt: string; answer: string }) => <div key={item.question_id}>
                          <dt className="font-semibold">{item.prompt}</dt><dd className="whitespace-pre-wrap break-words">{item.answer}</dd>
                        </div>)}
                      </dl>}
                      {features?.internship_invites && a.users?.id && <InternshipInvite candidate={a.users.id} jobs={internships} />}
                    </div>
                  )}
                  {features?.chat && chat === a.id && <RecruitmentChat key={a.id} application={a.id} />}
                  <div className="flex flex-wrap items-center gap-2 border-t border-ink-100 pt-3">
                    {!a.unlocked ? (
                      <Button size="sm" variant="outline" leftIcon={<Icon.Phone size={12}/>}
                        loading={unlock.isPending && unlock.variables === a.users?.id}
                        onClick={() => a.users?.id && unlock.mutate(a.users.id)}>
                        Unlock contact (1 credit)
                      </Button>
                    ) : (
                      <Badge tone="success">Contact unlocked</Badge>
                    )}
                    <Button size="sm" variant="ghost" leftIcon={<Icon.Download size={12}/>}
                      disabled={!a.unlocked || !a.has_resume}
                      loading={downloadCv.isPending && downloadCv.variables === a.users?.id}
                      onClick={() => a.users?.id && downloadCv.mutate(a.users.id)}>
                      {a.has_resume ? "Download CV (2 credits)" : "No CV uploaded"}
                    </Button>
                  </div>
                  {(unlock.isError && unlock.variables === a.users?.id) && (
                    <p className="text-xs text-danger-700">Couldn&apos;t unlock — out of unlocks and credits. <a href="/employer/credits" className="link">Top up</a>.</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
