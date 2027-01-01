// Screen 19b — Edit a posted job. Reuses the post-job form fields but PUTs to
// /api/employer/jobs/:id. Editing does NOT re-trigger admin approval and does
// NOT re-charge credits — the job stays in whatever status it's already in.
"use client";
import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { RemoteJobFields } from "@/components/RemoteJobFields";
import { JoiningUrgencyField } from "@/components/JoiningUrgencyField";
import { ContractFields } from "@/components/ContractFields";
import { ScreeningQuestionsEditor } from "@/components/ScreeningQuestionsEditor";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Section";

const JOB_TYPES = [
  { v: "full_time", l: "Full-time" },
  { v: "part_time", l: "Part-time" },
  { v: "contract", l: "Contract" },
  { v: "internship", l: "Internship" },
  { v: "walk_in", l: "🚶 Walk-in Drive" },
];

function statusTone(s?: string) {
  if (s === "active") return "success" as const;
  if (s === "pending_approval") return "warning" as const;
  if (s === "closed" || s === "rejected") return "danger" as const;
  return "muted" as const;
}

export default function EditJob() {
  const router = useRouter();
  const jobId = Number(useParams().id);

  // No single-job GET endpoint exists — pull the employer's jobs and pick this one.
  const { data, isLoading } = useQuery({ queryKey: ["emp-jobs"], queryFn: () => api("/api/employer/jobs") });
  const job = (data?.jobs ?? []).find((j: any) => j.id === jobId);

  const [f, setF] = useState<any>(null);
  const [err, setErr] = useState("");
  const [skillInput, setSkillInput] = useState("");

  function addSkill() {
    const parts = skillInput.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) return;
    setF((prev: any) => {
      const existing: string[] = Array.isArray(prev?.skills_required) ? prev.skills_required : [];
      return { ...prev, skills_required: Array.from(new Set([...existing, ...parts])) };
    });
    setSkillInput("");
  }
  function removeSkill(s: string) {
    setF((prev: any) => ({ ...prev, skills_required: (prev.skills_required as string[]).filter((x) => x !== s) }));
  }

  // Sector / category picker state (slugs drive the dropdowns; ids go to the API).
  const [selectedSectorSlug, setSelectedSectorSlug] = useState("");
  const [selectedCategorySlug, setSelectedCategorySlug] = useState("");

  const { data: sectorsData } = useQuery({ queryKey: ["sectors"], queryFn: () => api("/api/jobs/sectors") });
  const sectors: any[] = sectorsData?.sectors ?? [];

  const { data: catsData } = useQuery({
    queryKey: ["sector-cats", selectedSectorSlug],
    queryFn: () => api(`/api/jobs/sectors/${selectedSectorSlug}/categories`),
    enabled: !!selectedSectorSlug,
  });
  const categories: any[] = catsData?.categories ?? [];

  // Prefill the form once the job row is available.
  useEffect(() => {
    if (!job || f) return;
    setF({
      work_mode: job.work_mode ?? "onsite",
      remote_details: job.remote_details,
      job_title: job.job_title ?? "",
      job_description: job.job_description ?? "",
      screening_questions: job.screening_questions ?? [],
      salary_period: job.salary_period ?? "monthly",
      contract_terms: job.contract_terms,
      salary_min: job.salary_min ?? 0,
      salary_max: job.salary_max ?? 0,
      experience_required: job.experience_required ?? 0,
      skills_required: Array.isArray(job.skills_required)
        ? job.skills_required
        : (job.skills_required ? String(job.skills_required).split(",").map((s: string) => s.trim()).filter(Boolean) : []),
      location: job.location ?? "",
      joining_urgency: job.joining_urgency,
      job_type: job.job_type ?? "full_time",
      sector_id: job.sector_id ?? null,
      category_id: job.category_id ?? null,
      walkin_start_date: job.walkin_start_date ?? "",
      walkin_end_date: job.walkin_end_date ?? "",
      walkin_start_time: job.walkin_start_time ?? "",
      walkin_end_time: job.walkin_end_time ?? "",
      walkin_venue: job.walkin_venue ?? "",
      walkin_contact_name: job.walkin_contact_name ?? "",
      walkin_contact_phone: job.walkin_contact_phone ?? "",
    });
  }, [job, f]);

  // Map the saved sector_id -> slug once sectors load (so the dropdown shows it).
  useEffect(() => {
    if (!job?.sector_id || !sectors.length || selectedSectorSlug) return;
    const s = sectors.find((x) => x.id === job.sector_id);
    if (s) setSelectedSectorSlug(s.slug);
  }, [job, sectors, selectedSectorSlug]);

  // Map the saved category_id -> slug once that sector's categories load.
  useEffect(() => {
    if (!job?.category_id || !categories.length || selectedCategorySlug) return;
    const c = categories.find((x) => x.id === job.category_id);
    if (c) setSelectedCategorySlug(c.slug);
  }, [job, categories, selectedCategorySlug]);

  function handleSectorChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const slug = e.target.value;
    const sector = sectors.find((s) => s.slug === slug);
    setSelectedSectorSlug(slug);
    setSelectedCategorySlug("");
    setF({ ...f, sector_id: sector?.id ?? null, category_id: null });
  }

  function handleCategoryChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const slug = e.target.value;
    const cat = categories.find((c) => c.slug === slug);
    setSelectedCategorySlug(slug);
    setF({ ...f, category_id: cat?.id ?? null });
  }

  const save = useMutation({
    mutationFn: () => api(`/api/employer/jobs/${jobId}${job?.rejection_reason ? "?resubmit=1" : ""}`, {
      method: "PUT",
      body: JSON.stringify({
        ...f,
        remote_details: f.work_mode === "wfh" ? f.remote_details : null,
        contract_terms: f.job_type === "contract" ? f.contract_terms : null,
        screening_questions: f.job_type === "walk_in" ? [] : f.screening_questions,
        salary_min: Number(f.salary_min),
        salary_max: Number(f.salary_max),
        experience_required: Number(f.experience_required),
        skills_required: Array.isArray(f.skills_required)
          ? f.skills_required
          : String(f.skills_required).split(",").map((s: string) => s.trim()).filter(Boolean),
      }),
    }),
    onSuccess: () => router.push(job?.rejection_reason ? "/employer/jobs?posted=1" : "/employer/jobs?updated=1"),
    onError: (e: any) => setErr(apiErrorMessage(e)),
  });

  if (isLoading || (!f && job)) {
    return <div className="space-y-3"><Skeleton className="h-10 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>;
  }
  if (!job) {
    return (
      <Card>
        <CardHeader title="Job not found" description="This job doesn't exist or doesn't belong to your account." />
        <Button href="/employer/jobs" variant="outline">Back to your jobs</Button>
      </Card>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardHeader
          title="Edit job"
          description={job.rejection_reason ? "Address the review feedback before submitting. Resubmission uses your current posting allowance." : "Update the details candidates see for this job."}
        />
        {job?.rejection_reason && <p role="note">Reason for rejection: {job.rejection_reason}</p>}
        <form className="space-y-5" onSubmit={(e) => {
          e.preventDefault();
          if (!Array.isArray(f.skills_required) || f.skills_required.length === 0) {
            setErr("Add at least one required skill.");
            return;
          }
          setErr(""); save.mutate();
        }}>

          {/* Sector → Category picker */}
          <label className="field"><span className="label">Work mode</span><select className="select" value={f.work_mode} onChange={e => setF({ ...f, work_mode: e.target.value })}>
            <option value="onsite">On-site</option><option value="hybrid">Hybrid</option><option value="wfh">Work from home</option>
          </select></label>
          {f.work_mode === "wfh" && <RemoteJobFields value={f.remote_details ?? {}} onChange={remote_details => setF({ ...f, remote_details })} />}
          {f.job_type !== "walk_in" && <ScreeningQuestionsEditor questions={f.screening_questions} onChange={(screening_questions) => setF({ ...f, screening_questions })} />}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field">
              <label className="label">Sector <span className="text-ink-400">(optional)</span></label>
              <select className="select" value={selectedSectorSlug} onChange={handleSectorChange}>
                <option value="">— Select sector —</option>
                {sectors.map((s) => (
                  <option key={s.slug} value={s.slug}>{s.icon} {s.name_en}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label">Category <span className="text-ink-400">(optional)</span></label>
              <select className="select" value={selectedCategorySlug} onChange={handleCategoryChange} disabled={!selectedSectorSlug || categories.length === 0}>
                <option value="">— Select category —</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name_en}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label className="label">Job title <span className="text-danger-600">*</span></label>
            <input className="input" required minLength={3} value={f.job_title} onChange={(e) => setF({ ...f, job_title: e.target.value })} />
          </div>

          <div className="field">
            <label className="label">Description <span className="text-danger-600">*</span></label>
            <textarea className="textarea" rows={6} required minLength={20} value={f.job_description} onChange={(e) => setF({ ...f, job_description: e.target.value })} />
            <p className="help">At least 20 characters — describe the role, responsibilities, and ideal candidate.</p>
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
              <label className="label">Location <span className="text-danger-600">*</span></label>
              <div className="relative">
                <Icon.MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input className="input pl-10" required value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} placeholder="City, state" />
              </div>
            </div>
          </div>

          <div className="field">
            <label className="label">Skills required <span className="text-danger-600">*</span></label>
            <div className="flex gap-2">
              <input
                className="input flex-1"
                placeholder="e.g. Sales, Negotiation, MS Excel"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }}
              />
              <Button type="button" onClick={addSkill} leftIcon={<Icon.Plus size={14} />}>Add</Button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {(Array.isArray(f.skills_required) ? f.skills_required : []).map((s: string) => (
                <span key={s} className="chip">
                  {s}
                  <button type="button" onClick={() => removeSkill(s)} className="ml-1 text-ink-400 hover:text-danger-600" aria-label={`Remove ${s}`}><Icon.X size={12} /></button>
                </span>
              ))}
              {(!f.skills_required || f.skills_required.length === 0) && <p className="text-sm text-ink-500">No skills yet — add a few above.</p>}
            </div>
            <p className="help">Press Enter or click Add. 3–8 skills works best for AI matching.</p>
          </div>

          <div className="field">
            <label className="label">Type of role</label>
            <div className="flex flex-wrap gap-2">
              {JOB_TYPES.map((t) => (
                <button key={t.v} type="button" onClick={() => setF({ ...f, job_type: t.v, salary_period: t.v === "contract" && f.salary_period === "yearly" || t.v !== "contract" && f.salary_period === "daily" ? "monthly" : f.salary_period })} className={f.job_type === t.v ? "chip-active" : "chip"}>{t.l}</button>
              ))}
            </div>
          </div>

          {/* Walk-in specific fields */}
          {f.job_type === "contract" && <label className="block">Pay frequency<select className="input" value={f.salary_period} onChange={e => setF({ ...f, salary_period: e.target.value })}><option value="monthly">Monthly</option><option value="daily">Daily</option></select></label>}
          <JoiningUrgencyField value={f.joining_urgency} onChange={value => setF({ ...f, joining_urgency: value || null })} />
          {f.job_type === "contract" && <ContractFields terms={f.contract_terms ?? {}} onChange={contract_terms => setF({ ...f, contract_terms })} />}
          {f.job_type === "walk_in" && (
            <div className="rounded-2xl border-2 border-violet-200 bg-violet-50/60 p-5 space-y-4">
              <div className="flex items-center gap-2 text-violet-800 font-semibold">
                <span className="text-xl">🚶</span> Walk-in Drive Details
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field">
                  <label className="label">Start date <span className="text-danger-600">*</span></label>
                  <input className="input" type="date" required={f.job_type === "walk_in"} value={f.walkin_start_date ?? ""} onChange={(e) => setF({ ...f, walkin_start_date: e.target.value })} />
                </div>
                <div className="field">
                  <label className="label">End date</label>
                  <input className="input" type="date" min={f.walkin_start_date ?? undefined} value={f.walkin_end_date ?? ""} onChange={(e) => setF({ ...f, walkin_end_date: e.target.value })} />
                  <p className="help">Leave blank if single-day</p>
                </div>
                <div className="field">
                  <label className="label">Start time</label>
                  <input className="input" type="time" value={f.walkin_start_time ?? ""} onChange={(e) => setF({ ...f, walkin_start_time: e.target.value })} />
                </div>
                <div className="field">
                  <label className="label">End time</label>
                  <input className="input" type="time" value={f.walkin_end_time ?? ""} onChange={(e) => setF({ ...f, walkin_end_time: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label className="label">Venue / Full address <span className="text-danger-600">*</span></label>
                <textarea className="textarea" rows={2} required={f.job_type === "walk_in"} value={f.walkin_venue ?? ""} onChange={(e) => setF({ ...f, walkin_venue: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field">
                  <label className="label">Contact person name</label>
                  <input className="input" value={f.walkin_contact_name ?? ""} onChange={(e) => setF({ ...f, walkin_contact_name: e.target.value })} />
                </div>
                <div className="field">
                  <label className="label">Contact phone</label>
                  <input className="input" type="tel" value={f.walkin_contact_phone ?? ""} onChange={(e) => setF({ ...f, walkin_contact_phone: e.target.value })} />
                </div>
              </div>
            </div>
          )}

          {err && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={save.isPending} rightIcon={<Icon.Check size={14} />}>{job?.rejection_reason ? "Resubmit for approval" : "Save changes"}</Button>
            <Button type="button" variant="ghost" onClick={() => router.push("/employer/jobs")}>Cancel</Button>
          </div>
        </form>
      </Card>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card>
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-500">Current status</div>
            <Badge tone={statusTone(job.status)}>{job.status ?? "—"}</Badge>
          </div>
          <p className="mt-2 text-sm text-ink-600">{job.rejection_reason
            ? "Resubmitting sends this job back for admin review under your current plan quota."
            : "Edits keep this status — a live job stays live, and you won't be charged again."}</p>
        </Card>
      </aside>
    </div>
  );
}
