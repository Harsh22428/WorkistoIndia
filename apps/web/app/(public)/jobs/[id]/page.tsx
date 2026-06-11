// Screen 3 — Job Details
"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { isAuthErrorCode } from "@workisto/shared";
import { Container, Skeleton } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";

function fmtSalary(min?: number, max?: number) {
  if (!min && !max) return "Salary not disclosed";
  const f = (n: number) => n >= 100000 ? `${(n / 100000).toFixed(1)}L` : `${Math.round(n / 1000)}k`;
  return `₹${f(min ?? max!)}${min && max ? ` – ${f(max)}` : ""}`;
}

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ["job", id], queryFn: () => api(`/api/jobs/${id}`) });

  // api() throws Error(<server error code>). Only a genuine auth failure should
  // bounce to /login — otherwise a logged-in user (e.g. one who already applied)
  // would get kicked out instead of seeing why the action didn't go through.
  const ACTION_ERRORS: Record<string, string> = {
    already_applied: "You've already applied to this job.",
    job_not_active: "This job is no longer accepting applications.",
  };
  function onActionError(e: any) {
    const code = e?.message ?? "";
    if (isAuthErrorCode(code)) { router.push(`/login?next=/jobs/${id}`); return; }
    setToast({ type: "err", msg: ACTION_ERRORS[code] ?? "Something went wrong. Please try again." });
  }

  const apply = useMutation({
    mutationFn: () => api("/api/candidate/apply-job", { method: "POST", body: JSON.stringify({ job_id: Number(id) }) }),
    // Applying is always FREE. Right after, send the candidate to the plan
    // comparison so they can choose how to get hired faster (prices shown there).
    onSuccess: () => router.push("/candidate/booster?applied=1"),
    onError: onActionError,
  });
  const save = useMutation({
    mutationFn: () => api("/api/candidate/save-job", { method: "POST", body: JSON.stringify({ job_id: Number(id) }) }),
    onSuccess: () => setToast({ type: "ok", msg: "Saved to your jobs list." }),
    onError: onActionError,
  });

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
                <span className="font-medium text-ink-800">{j.employers?.company_name ?? "Workistoindia"}</span>
                {verified && <Badge tone="success" icon={<Icon.ShieldCheck size={12} />}>Verified</Badge>}
                <span className="inline-flex items-center gap-1"><Icon.MapPin size={14} /> {j.location}</span>
                <span className="inline-flex items-center gap-1"><Icon.Briefcase size={14} /> {(j.job_type ?? "").replace("_", " ")}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge tone="brand" icon={<Icon.Coins size={12} />}>{fmtSalary(j.salary_min, j.salary_max)}</Badge>
                {typeof j.experience_required === "number" && <Badge tone="muted">{j.experience_required}+ yrs experience</Badge>}
                {j.is_featured && <Badge tone="accent" icon={<Icon.Sparkles size={12} />}>Featured</Badge>}
              </div>
            </div>
          </div>
        </Container>
      </section>

      <Container className="py-8 md:py-10">
        <div className="grid gap-6 md:grid-cols-[1fr_320px]">
          <article className="space-y-6">
            <div className="card">
              <h2 className="text-xl">About the role</h2>
              <div className="prose prose-sm mt-3 max-w-none whitespace-pre-wrap text-ink-700">{j.job_description}</div>
            </div>

            {skills.length > 0 && (
              <div className="card">
                <h2 className="text-xl">Skills required</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {skills.map((s) => <span key={s} className="chip">{s}</span>)}
                </div>
              </div>
            )}

            <div className="card">
              <h2 className="text-xl">What you'll do</h2>
              <ul className="mt-3 space-y-2 text-sm text-ink-700">
                {[
                  "Own day-to-day execution of the role.",
                  "Work cross-functionally with peers and leads.",
                  "Hit defined KRAs and report progress weekly.",
                ].map((p, i) => (
                  <li key={i} className="flex gap-2"><Icon.Check className="mt-0.5 text-success-600" size={16} /><span>{p}</span></li>
                ))}
              </ul>
            </div>
          </article>

          {/* Sticky sidebar (desktop) */}
          <aside className="space-y-4 md:sticky md:top-20 md:self-start">
            <div className="card">
              <Button onClick={() => apply.mutate()} loading={apply.isPending} className="w-full" size="lg" rightIcon={<Icon.ArrowRight size={16} />}>Apply now</Button>
              <Button onClick={() => save.mutate()} variant="outline" className="mt-2 w-full" leftIcon={<Icon.Bookmark size={16} />}>Save job</Button>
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
              <p className="mt-2 text-sm text-ink-600">{j.employers?.company_description ?? "Verified employer on Workistoindia."}</p>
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
                  Workistoindia <span className="font-semibold">never charges</span> a fee for applying. Report scams to <a className="link" href="mailto:report@workistoindia.com">report@workistoindia.com</a>.
                </div>
              </div>
            </div>
          </aside>
        </div>
      </Container>

      {/* Sticky mobile apply bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-ink-100 bg-white p-3 shadow-2xl safe-pb md:hidden">
        <div className="flex gap-2">
          <Button onClick={() => save.mutate()} variant="outline" leftIcon={<Icon.Bookmark size={16} />}>Save</Button>
          <Button onClick={() => apply.mutate()} loading={apply.isPending} className="flex-1" rightIcon={<Icon.ArrowRight size={16} />}>Apply now</Button>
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
