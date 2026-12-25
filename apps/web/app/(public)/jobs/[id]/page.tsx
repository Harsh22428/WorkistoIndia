// Screen 3 — Job Details
"use client";
import { joiningLabels, type JoiningUrgency, contractFacts, remoteFields } from "@workisto/shared";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { currentScreeningAnswer, isAuthErrorCode, prepareScreeningAnswers, type ScreeningDraft, type ScreeningQuestion } from "@workisto/shared";
import { Container, Skeleton } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { BrandName } from "@/components/ui/BrandName";

function fmtSalary(min?: number, max?: number, period?: string) {
  if (!min && !max) return "Salary not disclosed";
  const f = (n: number) => n >= 100000 ? `${(n / 100000).toFixed(1)}L` : `${Math.round(n / 1000)}k`;
  const suffix = period === "yearly" ? "/yr" : period === "daily" ? "/day" : "/mo";
  return `₹${f(min ?? max!)}${min && max ? ` – ${f(max)}` : ""}${suffix}`;
}

const WORK_MODE_LABEL: Record<string, string> = { wfh: "Work from home", hybrid: "Hybrid", onsite: "On-site" };
const DEPOSIT_TIMING_LABEL: Record<string, string> = {
  before_joining: "before joining", at_joining: "at the time of joining", after_joining: "after joining",
};

// Human label for the experience range stored as min/max months + a type.
function fmtExperience(type?: string, minM?: number | null, maxM?: number | null) {
  if (type === "fresher") return "Fresher";
  const toLabel = (m: number) => {
    const y = Math.floor(m / 12), mo = m % 12;
    return [y ? `${y}y` : "", mo ? `${mo}m` : ""].filter(Boolean).join(" ") || "0";
  };
  if (minM != null && maxM != null && maxM > 0) return `${toLabel(minM)} – ${toLabel(maxM)} experience`;
  if (minM != null && minM > 0) return `${toLabel(minM)}+ experience`;
  if (type === "both") return "Fresher / Experienced";
  return null;
}

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [screening, setScreening] = useState<ScreeningDraft>({});
  const [showQuestions, setShowQuestions] = useState(false);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["job", id], queryFn: () => api(`/api/jobs/${id}`) });
  const questions: ScreeningQuestion[] = data?.job?.screening_questions ?? [];
  const viewed = data?.job?.id;
  useEffect(() => {
    if (!viewed) return;
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) return api(`/api/candidate/job-views/${viewed}`, { method: "POST" });
    }).catch(() => {});
  }, [viewed]);

  // Has the signed-in candidate already applied to THIS job? Resolves to false
  // for visitors, non-candidate roles (the applications call 403s), and any
  // fetch error — the Apply button then behaves normally and the API's
  // already_applied guard stays the source of truth.
  const { data: appliedData } = useQuery({
    queryKey: ["job-applied", id],
    queryFn: async () => {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return { applied: false };
      try {
        const res = await api<{ applications: any[] }>("/api/candidate/applications");
        const jobId = Number(id);
        return { applied: (res.applications ?? []).some((a) => a.job_id === jobId || a.jobs?.id === jobId) };
      } catch {
        return { applied: false };
      }
    },
  });
  const alreadyApplied = appliedData?.applied ?? false;

  // api() throws Error(<server error code>). Only a genuine auth failure should
  // bounce to /login — otherwise a logged-in user (e.g. one who already applied)
  // would get kicked out instead of seeing why the action didn't go through.
  const ACTION_ERRORS: Record<string, string> = {
    already_applied: "You've already applied to this job.",
    job_not_active: "This job is no longer accepting applications.",
    screening_changed: "The screening questions changed. Review the updated questions before applying.",
    screening_required: "Answer each required screening question.",
    screening_invalid: "Check your screening answers and try again.",
    // Logged in, but the wrong account type. Employers/partners can't apply —
    // only candidate accounts can. Tell them plainly instead of "went wrong".
    forbidden: "Only candidate accounts can apply. Please sign in with a job-seeker account.",
    account_suspended: "Your account is suspended. Contact support@jobodaya.com.",
  };
  function onActionError(e: any) {
    const code = e?.message ?? "";
    if (isAuthErrorCode(code)) { router.push(`/login?next=/jobs/${id}`); return; }
    // Server says this candidate already applied (e.g. from another tab/device
    // before this page's applied-check refreshed) — flip the button too.
    if (code === "already_applied") queryClient.setQueryData(["job-applied", id], { applied: true });
    if (code === "screening_changed") { setShowQuestions(true); void refetch(); }
    setToast({ type: "err", msg: ACTION_ERRORS[code] ?? "Something went wrong. Please try again." });
  }

  // Guard candidate-only actions: if there's no session, send the user to
  // /login carrying the job URL as `next` so that after signing in they land
  // back on THIS job page (via /callback?next=...) ready to apply. Returns
  // false when it redirected, so callers skip the API call entirely (avoids a
  // guaranteed 401 and the noisy console error it logs).
  async function ensureLoggedIn(): Promise<boolean> {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      router.push(`/login?next=/jobs/${id}`);
      return false;
    }
    return true;
  }

  const apply = useMutation({
    mutationFn: () => {
      const prepared = prepareScreeningAnswers(questions, screening);
      if (prepared.incomplete) throw new Error("screening_required");
      return api("/api/candidate/apply-job", { method: "POST", body: JSON.stringify({
        job_id: Number(id), screening_version: questions.length ? data.job.screening_version : undefined, answers: prepared.answers,
      }) });
    },
    onSuccess: () => {
      queryClient.setQueryData(["job-applied", id], { applied: true });
      router.push("/candidate/applications");
    },
    onError: onActionError,
  });
  const save = useMutation({
    mutationFn: () => api("/api/candidate/save-job", { method: "POST", body: JSON.stringify({ job_id: Number(id) }) }),
    onSuccess: () => setToast({ type: "ok", msg: "Saved to your jobs list." }),
    onError: onActionError,
  });

  async function startApply() {
    if (!(await ensureLoggedIn())) return;
    if (!questions.length) { apply.mutate(); return; }
    setShowQuestions(true);
    requestAnimationFrame(() => {
      document.getElementById("screening-questions")?.scrollIntoView({ block: "start" });
      document.getElementById("screening-questions")?.focus({ preventScroll: true });
    });
  }

  if (isLoading) {
    return (
      <Container className="py-8">
        <div className="grid gap-6 md:grid-cols-[1fr_320px]">
          <div className="card space-y-4"><Skeleton className="h-8 w-2/3"/><Skeleton className="h-4 w-1/3"/><Skeleton className="h-4 w-1/2"/><Skeleton className="h-32 w-full"/></div>
          <div className="card space-y-3"><Skeleton className="h-6 w-1/2"/><Skeleton className="h-3 w-full"/></div>
        </div>
      </Container>
    );
  }

  const j = data?.job;
  if (!j) {
    return <Container className="py-12"><div className="card">Job not found.</div></Container>;
  }

  const skills: string[] = Array.isArray(j.skills_required) ? j.skills_required : (j.skills_required ?? "").split(/[,;]/).map((s: string) => s.trim()).filter(Boolean);
  const verified = j.employers?.verification_status === "verified";
  const isWalkin = j.job_type === "walk_in";

  function fmtWalkinDate(start?: string, end?: string) {
    if (!start) return null;
    const fmt = (d: string) => new Date(d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    if (end && end !== start) return `${fmt(start)} – ${fmt(end)}`;
    return fmt(start);
  }
  const walkinDate = fmtWalkinDate(j.walkin_start_date, j.walkin_end_date);
  const walkinTime = j.walkin_start_time
    ? `${j.walkin_start_time}${j.walkin_end_time ? ` – ${j.walkin_end_time}` : ""}`
    : null;
  const mapsUrl = j.walkin_venue
    ? `https://maps.google.com/maps?q=${encodeURIComponent(j.walkin_venue)}`
    : null;

  return (
    <>
      {/* Breadcrumb / hero */}
      <section className="border-b border-ink-100 bg-white">
        <Container className="py-6 md:py-10">
          <div className="text-xs text-ink-500">
            <Link href="/" className="hover:text-ink-700">Home</Link> <span className="mx-1">›</span>
            <Link href="/jobs" className="hover:text-ink-700">Jobs</Link> <span className="mx-1">›</span>
            <span className="text-ink-700">{j.job_title}</span>
          </div>
          <div className="mt-4 flex flex-wrap items-start gap-4 md:gap-6">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-gradient text-white shadow-pop md:h-20 md:w-20">
              <Icon.Briefcase size={28} />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-balance">{j.job_title}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-600">
                <span className="font-medium text-ink-800">{j.employers?.company_name ?? <BrandName />}</span>
                {verified && <Badge tone="success" icon={<Icon.ShieldCheck size={12} />}>Verified</Badge>}
                <span className="inline-flex items-center gap-1"><Icon.MapPin size={14} /> {j.location}</span>
                <span className="inline-flex items-center gap-1"><Icon.Briefcase size={14} /> {(j.job_type ?? "").replace("_", " ")}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {isWalkin && (
                  <Badge tone="brand" icon={<span>🚶</span>}>Walk-in Drive</Badge>
                )}
                <Badge tone="brand" icon={<Icon.Coins size={12} />}>{fmtSalary(j.salary_min, j.salary_max, j.salary_period)}</Badge>
                {j.joining_urgency && <span>Joining urgency: {joiningLabels[j.joining_urgency as JoiningUrgency]?.en}</span>}
                {j.contract_terms && contractFacts(j.contract_terms).map(([label, value]) => <span key={label}>{label}: {value}</span>)}
                {j.work_mode && j.work_mode !== "onsite" && <Badge tone="muted" icon={<Icon.MapPin size={12} />}>{WORK_MODE_LABEL[j.work_mode] ?? j.work_mode}</Badge>}
                {fmtExperience(j.experience_type, j.experience_min_months, j.experience_max_months) && (
                  <Badge tone="muted">{fmtExperience(j.experience_type, j.experience_min_months, j.experience_max_months)}</Badge>
                )}
                {typeof j.vacancies === "number" && j.vacancies > 1 && <Badge tone="muted" icon={<Icon.Users size={12} />}>{j.vacancies} openings</Badge>}
                {j.is_featured && <Badge tone="accent" icon={<Icon.Sparkles size={12} />}>Featured</Badge>}
              </div>
            </div>
          </div>
        </Container>
      </section>

      <Container className="py-8 md:py-10">
        <div className="grid gap-6 md:grid-cols-[1fr_320px]">
          <article className="space-y-6">
            {/* Walk-in info card */}
            {isWalkin && (
              <div className="card border-2 border-violet-200 bg-violet-50/60">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">🚶</span>
                  <h2 className="text-xl font-bold text-violet-900">Walk-in Drive Details</h2>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {walkinDate && (
                    <div className="flex items-start gap-3">
                      <Icon.Calendar className="mt-0.5 shrink-0 text-violet-600" size={18} />
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wide text-violet-500">Date</div>
                        <div className="font-semibold text-violet-900">{walkinDate}</div>
                        {walkinTime && <div className="text-sm text-violet-700">{walkinTime}</div>}
                      </div>
                    </div>
                  )}
                  {j.walkin_venue && (
                    <div className="flex items-start gap-3">
                      <Icon.MapPin className="mt-0.5 shrink-0 text-violet-600" size={18} />
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wide text-violet-500">Venue</div>
                        <div className="font-semibold text-violet-900">{j.walkin_venue}</div>
                      </div>
                    </div>
                  )}
                  {j.walkin_contact_name && (
                    <div className="flex items-start gap-3">
                      <Icon.Users className="mt-0.5 shrink-0 text-violet-600" size={18} />
                      <div>
                        <div className="text-xs font-semibold uppercase tracking-wide text-violet-500">Contact Person</div>
                        <div className="font-semibold text-violet-900">{j.walkin_contact_name}</div>
                        {j.walkin_contact_phone && (
                          <a href={`tel:${j.walkin_contact_phone}`} className="text-sm text-violet-700 hover:underline">{j.walkin_contact_phone}</a>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <div className="mt-4 rounded-xl bg-violet-100 p-3 text-sm text-violet-800">
                  <strong>No registration needed.</strong> Just walk in with your ID proof and any relevant documents during the drive timings.
                </div>
              </div>
            )}

            <div className="card">
              <h2 className="text-xl">About the role</h2>
              <div className="prose prose-sm mt-3 max-w-none whitespace-pre-wrap text-ink-700">{j.job_description}</div>
            </div>

            {/* Structured job details (vacancies, timing, benefits, requirements) */}
            {(() => {
              const timing = j.shift_start
                ? `${j.shift_start}${j.shift_end ? ` – ${j.shift_end}` : ""}`
                : null;
              const benefits: string[] = Array.isArray(j.benefits) ? j.benefits : [];
              const requirements: string[] = Array.isArray(j.joining_requirements) ? j.joining_requirements : [];
              const rows: { label: string; value: React.ReactNode }[] = [];
              if (typeof j.vacancies === "number") rows.push({ label: "Vacancies", value: `${j.vacancies} ${j.vacancies === 1 ? "opening" : "openings"}` });
              if (j.work_mode) rows.push({ label: "Work mode", value: WORK_MODE_LABEL[j.work_mode] ?? j.work_mode });
              if (j.work_mode === "wfh" && j.remote_details)
                rows.push(...remoteFields(j.remote_details).map(({ key, label }) => ({ label, value: j.remote_details[key] })));
              if (timing) rows.push({ label: "Timing", value: timing });
              if (j.working_days) rows.push({ label: "Working days", value: j.working_days });
              if (j.weekly_off) rows.push({ label: "Weekly off", value: j.weekly_off });
              const show = rows.length > 0 || benefits.length > 0 || requirements.length > 0 || j.has_deposit;
              if (!show) return null;
              return (
                <div className="card space-y-4">
                  <h2 className="text-xl">Job details</h2>
                  {rows.length > 0 && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {rows.map((r) => (
                        <div key={r.label} className="rounded-xl bg-ink-50 p-3">
                          <div className="text-xs text-ink-500">{r.label}</div>
                          <div className="font-semibold text-ink-800">{r.value}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {benefits.length > 0 && (
                    <div>
                      <div className="text-sm font-semibold text-ink-700">Incentives & benefits</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {benefits.map((b) => <span key={b} className="chip">{b}</span>)}
                      </div>
                    </div>
                  )}
                  {requirements.length > 0 && (
                    <div>
                      <div className="text-sm font-semibold text-ink-700">Required at joining</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {requirements.map((rq) => <span key={rq} className="chip">{rq}</span>)}
                      </div>
                    </div>
                  )}
                  {j.has_deposit && (
                    <div className="rounded-xl border border-warning-200 bg-warning-50/60 p-3">
                      <div className="flex items-center gap-2 text-sm font-semibold text-ink-800">
                        <Icon.ShieldCheck size={16} className="text-warning-600" /> Security deposit: ₹{Number(j.deposit_amount ?? 0).toLocaleString("en-IN")}
                        {j.deposit_timing && <span className="font-normal text-ink-600">({DEPOSIT_TIMING_LABEL[j.deposit_timing] ?? j.deposit_timing})</span>}
                      </div>
                      {j.deposit_reason && <p className="mt-1 text-sm text-ink-600">{j.deposit_reason}</p>}
                      <p className="mt-2 text-xs text-danger-700">⚠️ Verify the employer before paying any deposit. <BrandName /> never asks for money to apply. Report scams to report@jobodaya.com.</p>
                    </div>
                  )}
                </div>
              );
            })()}

            {skills.length > 0 && (
              <div className="card">
                <h2 className="text-xl">Skills required</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {skills.map((s) => <span key={s} className="chip">{s}</span>)}
                </div>
              </div>
            )}
            {showQuestions && questions.length > 0 && !alreadyApplied && !isWalkin && (
              <form id="screening-questions" tabIndex={-1} className="card space-y-3 scroll-mt-24" onSubmit={(event) => { event.preventDefault(); apply.mutate(); }}>
                <h2 className="text-xl">Screening questions</h2>
                <p className="text-sm text-ink-600">The employer can read these answers when reviewing your application.</p>
                {questions.map((question) => <label key={question.id} className="block">
                  <span className="label">{question.prompt}{question.required ? " (required)" : " (optional)"}</span>
                  <textarea className="textarea" rows={2} maxLength={500} required={question.required}
                    value={currentScreeningAnswer(question, screening)} onChange={(event) => setScreening((previous) => ({ ...previous, [question.id]: { prompt: question.prompt, answer: event.target.value } }))} />
                </label>)}
                <Button type="submit" loading={apply.isPending}>Submit application</Button>
              </form>
            )}
          </article>

          {/* Sticky sidebar (desktop) */}
          <aside className="space-y-4 md:sticky md:top-20 md:self-start">
            <div className="card">
              {isWalkin ? (
                <>
                  {mapsUrl && (
                    <a href={mapsUrl} target="_blank" rel="noreferrer">
                      <Button className="w-full bg-violet-600 hover:bg-violet-700" size="lg" leftIcon={<Icon.MapPin size={16} />}>Get Directions</Button>
                    </a>
                  )}
                  <Button onClick={async () => { if (await ensureLoggedIn()) save.mutate(); }} variant="outline" className="mt-2 w-full" leftIcon={<Icon.Bookmark size={16} />}>Save drive</Button>
                  <p className="mt-3 text-center text-xs text-ink-500">Just walk in — no prior registration needed.</p>
                </>
              ) : (
                <>
                  <div className="mb-3 rounded-xl bg-danger-50 p-2.5 text-center text-xs font-medium text-danger-700">
                    🛡️ Never pay money to apply or join. Applying is always free.
                  </div>
                  {alreadyApplied ? (
                    <Button className="w-full" size="lg" variant="soft" disabled leftIcon={<Icon.Check size={16} />}>Applied</Button>
                  ) : (
                    <Button onClick={() => void startApply()} loading={apply.isPending} className="w-full" size="lg" rightIcon={<Icon.ArrowRight size={16} />}>Apply now</Button>
                  )}
                  <Button onClick={async () => { if (await ensureLoggedIn()) save.mutate(); }} variant="outline" className="mt-2 w-full" leftIcon={<Icon.Bookmark size={16} />}>Save job</Button>
                </>
              )}
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-ink-50 p-3">
                  <div className="text-xs text-ink-500">Posted</div>
                  <div className="font-semibold">{j.created_at ? new Date(j.created_at).toLocaleDateString() : "Recently"}</div>
                </div>
                <div className="rounded-xl bg-ink-50 p-3">
                  <div className="text-xs text-ink-500">Applicants</div>
                  <div className="font-semibold">{j.applicant_count ?? "—"}</div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="font-display text-base font-semibold">About the company</div>
              <p className="mt-2 text-sm text-ink-600">{j.employers?.company_description ?? "Verified employer on "}<BrandName />.</p>
              <div className="mt-3 space-y-2 text-sm">
                {j.employers?.industry && <div className="flex items-center gap-2 text-ink-600"><Icon.Building size={14} /> {j.employers.industry}</div>}
                {j.employers?.location && <div className="flex items-center gap-2 text-ink-600"><Icon.MapPin size={14} /> {j.employers.location}</div>}
                {j.employers?.website && <a href={j.employers.website} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-2 text-sm"><Icon.Globe size={14} /> Visit website</a>}
              </div>
            </div>

            <div className="card bg-brand-50/60">
              <div className="flex items-start gap-3">
                <Icon.ShieldCheck className="mt-0.5 text-brand-700" />
                <div className="text-sm text-ink-700">
                  <BrandName /> <span className="font-semibold">never charges</span> a fee for applying. Report scams to <a className="link" href="mailto:report@jobodaya.com">report@jobodaya.com</a> or visit the <Link href="/safety" className="link">Safety Center</Link>.
                </div>
              </div>
            </div>
          </aside>
        </div>
      </Container>

      {/* Sticky mobile action bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-ink-100 bg-white p-3 shadow-2xl safe-pb md:hidden">
        <div className="flex gap-2">
          <Button onClick={async () => { if (await ensureLoggedIn()) save.mutate(); }} variant="outline" leftIcon={<Icon.Bookmark size={16} />}>Save</Button>
          {isWalkin && mapsUrl ? (
            <a href={mapsUrl} target="_blank" rel="noreferrer" className="flex-1">
              <Button className="w-full bg-violet-600 hover:bg-violet-700" leftIcon={<Icon.MapPin size={16} />}>Get Directions</Button>
            </a>
          ) : alreadyApplied ? (
            <Button className="flex-1" variant="soft" disabled leftIcon={<Icon.Check size={16} />}>Applied</Button>
          ) : (
            <Button onClick={() => void startApply()} loading={apply.isPending} className="flex-1" rightIcon={<Icon.ArrowRight size={16} />}>Apply now</Button>
          )}
        </div>
      </div>

      {toast && (
        <div role="status" className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-full bg-ink-900 px-4 py-2 text-sm text-white shadow-2xl md:bottom-6">
          {toast.msg}
        </div>
      )}
    </>
  );
}
