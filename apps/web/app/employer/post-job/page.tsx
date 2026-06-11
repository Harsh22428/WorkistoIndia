// Screen 18 — Post Job
"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

const JOB_TYPES = [
  { v: "full_time", l: "Full-time" },
  { v: "part_time", l: "Part-time" },
  { v: "contract", l: "Contract" },
  { v: "internship", l: "Internship" },
];

export default function PostJob() {
  const router = useRouter();
  const ent = useQuery({ queryKey: ["emp-entitlements"], queryFn: () => api("/api/employer/entitlements") });
  const jobsLeft = ent.data?.job_posts_remaining ?? 0;
  const credits = ent.data?.credits ?? 0;
  const canPost = jobsLeft > 0 || credits >= 9;
  const [f, setF] = useState<any>({ job_title: "", job_description: "", salary_min: 0, salary_max: 0, experience_required: 0, skills_required: "", location: "", job_type: "full_time" });
  const [err, setErr] = useState("");
  const post = useMutation({
    mutationFn: () => api("/api/employer/post-job", { method: "POST", body: JSON.stringify({
      ...f, salary_min: Number(f.salary_min), salary_max: Number(f.salary_max), experience_required: Number(f.experience_required),
      skills_required: f.skills_required.split(",").map((s: string) => s.trim()).filter(Boolean),
    }) }),
    onSuccess: () => router.push("/employer/jobs?posted=1"),
    onError: (e: any) => setErr(e.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardHeader title="Post a job" description={jobsLeft > 0 ? "Uses 1 job post from your plan. Goes live after admin approval — usually within an hour." : "Costs 9 credits. Goes live after admin approval — usually within an hour."} />
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); post.mutate(); }}>
          <div className="field">
            <label className="label">Job title</label>
            <input className="input" placeholder="e.g. Sales Executive — Pune" required value={f.job_title} onChange={(e) => setF({ ...f, job_title: e.target.value })} />
          </div>

          <div className="field">
            <label className="label">Description</label>
            <textarea className="textarea" rows={6} placeholder="What will the candidate do? Who's the ideal fit?" required value={f.job_description} onChange={(e) => setF({ ...f, job_description: e.target.value })} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field">
              <label className="label">Salary minimum (₹/yr)</label>
              <input className="input" type="number" min={0} value={f.salary_min} onChange={(e) => setF({ ...f, salary_min: e.target.value })} />
            </div>
            <div className="field">
              <label className="label">Salary maximum (₹/yr)</label>
              <input className="input" type="number" min={0} value={f.salary_max} onChange={(e) => setF({ ...f, salary_max: e.target.value })} />
            </div>
            <div className="field">
              <label className="label">Experience (yrs)</label>
              <input className="input" type="number" min={0} value={f.experience_required} onChange={(e) => setF({ ...f, experience_required: e.target.value })} />
            </div>
            <div className="field">
              <label className="label">Location</label>
              <div className="relative">
                <Icon.MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input className="input pl-10" required value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} placeholder="City, state" />
              </div>
            </div>
          </div>

          <div className="field">
            <label className="label">Skills required</label>
            <input className="input" placeholder="comma-separated, e.g. Sales, Negotiation, MS Excel" required value={f.skills_required} onChange={(e) => setF({ ...f, skills_required: e.target.value })} />
            <p className="help">3–8 skills works best for AI matching.</p>
          </div>

          <div className="field">
            <label className="label">Type of role</label>
            <div className="flex flex-wrap gap-2">
              {JOB_TYPES.map((t) => (
                <button key={t.v} type="button" onClick={() => setF({ ...f, job_type: t.v })} className={f.job_type === t.v ? "chip-active" : "chip"}>{t.l}</button>
              ))}
            </div>
          </div>

          {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err === "insufficient_credits" ? "You're out of job posts and credits. Buy a plan to continue." : err}</div>}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={post.isPending} disabled={!canPost} rightIcon={<Icon.ArrowRight size={14} />}>Publish job</Button>
            <Button type="button" variant="ghost" onClick={() => router.back()}>Cancel</Button>
          </div>
          {!canPost && !ent.isLoading && (
            <p className="text-sm text-ink-600">No job posts or credits left. <a href="/employer/credits" className="link font-semibold">View plans →</a></p>
          )}
        </form>
      </Card>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card variant="muted">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-brand text-white"><Icon.Sparkles size={16} /></div>
            <div>
              <div className="font-semibold">Tips for better matches</div>
              <ul className="mt-2 space-y-1.5 text-sm text-ink-600">
                <li className="flex gap-2"><Icon.Check className="text-success-600" size={14}/> Use a specific title (eg. "Field Sales Executive") rather than "Sales".</li>
                <li className="flex gap-2"><Icon.Check className="text-success-600" size={14}/> Add a salary range — listings with one get 3× more applicants.</li>
                <li className="flex gap-2"><Icon.Check className="text-success-600" size={14}/> Mention 5–8 skills for the best AI ranking.</li>
              </ul>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-start gap-3">
            <Icon.Wallet className="mt-0.5 text-brand" />
            <div className="text-sm">
              <div className="font-semibold">{jobsLeft > 0 ? `${jobsLeft} job post${jobsLeft === 1 ? "" : "s"} left in your plan` : `${credits} credits available`}</div>
              <p className="mt-1 text-ink-600">{jobsLeft > 0 ? "Refunded automatically if your post is rejected." : "Posting costs 9 credits — refunded if rejected."}</p>
            </div>
          </div>
        </Card>
      </aside>
    </div>
  );
}
