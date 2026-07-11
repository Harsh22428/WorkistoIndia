"use client";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";

export interface WorkExperienceEntry {
  company_name: string;
  job_title: string;
  employment_type: string;
  is_current: boolean;
  location: string;
  start_date: string;
  end_date: string;
  exp_years?: number | "";
  exp_months?: number | "";
  description: string;
}

export interface ExperienceForm {
  candidate_type: "fresher" | "experienced" | "";
  professional_summary: string;
  work_experiences: WorkExperienceEntry[];
}

const EMPTY_EXPERIENCE: WorkExperienceEntry = {
  company_name: "", job_title: "", employment_type: "", is_current: false,
  location: "", start_date: "", end_date: "", exp_years: "", exp_months: "", description: "",
};

// Step 3 — Professional Summary & Experience. Freshers only fill an optional
// summary; experienced candidates add 1+ work experience entries instead.
export function ExperienceStep({
  form,
  onChange,
}: {
  form: ExperienceForm;
  onChange: (patch: Partial<ExperienceForm>) => void;
}) {
  function addEntry() {
    onChange({ work_experiences: [...form.work_experiences, { ...EMPTY_EXPERIENCE }] });
  }
  function updateEntry(i: number, patch: Partial<WorkExperienceEntry>) {
    const next = form.work_experiences.map((e, idx) => (idx === i ? { ...e, ...patch } : e));
    onChange({ work_experiences: next });
  }
  function removeEntry(i: number) {
    onChange({ work_experiences: form.work_experiences.filter((_, idx) => idx !== i) });
  }

  return (
    <div className="space-y-5">
      <div className="field">
        <label className="label">Are you a fresher or experienced?</label>
        <div className="grid grid-cols-2 gap-2">
          {(["fresher", "experienced"] as const).map((t) => {
            const active = form.candidate_type === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => onChange({ candidate_type: t })}
                className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${active ? "border-brand bg-brand-50" : "border-ink-100 bg-white hover:border-ink-200"}`}
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${active ? "bg-brand text-white" : "bg-ink-100 text-ink-600"}`}>
                  {t === "fresher" ? <Icon.Sparkles size={16} /> : <Icon.Briefcase size={16} />}
                </span>
                <span className="text-sm font-semibold capitalize text-ink-900">{t}</span>
                {active && <Icon.Check size={16} className="ml-auto shrink-0 text-brand" />}
              </button>
            );
          })}
        </div>
      </div>

      {form.candidate_type === "fresher" && (
        <div className="field">
          <label className="label">Professional summary (optional)</label>
          <textarea className="input min-h-[100px]" placeholder="A short summary of your strengths and career goals." value={form.professional_summary} onChange={(e) => onChange({ professional_summary: e.target.value })} />
        </div>
      )}

      {form.candidate_type === "experienced" && (
        <div>
          <div className="flex items-center justify-between">
            <label className="label mb-0">Work experience</label>
            <Button type="button" variant="ghost" size="sm" onClick={addEntry} leftIcon={<Icon.Plus size={14} />}>Add company</Button>
          </div>

          <div className="mt-3 space-y-4">
            {form.work_experiences.map((entry, i) => (
              <div key={i} className="rounded-2xl border border-ink-100 bg-ink-50 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-semibold text-ink-900">Experience {i + 1}</span>
                  <button type="button" onClick={() => removeEntry(i)} className="btn-icon btn-outline" aria-label="Remove experience"><Icon.X size={14} /></button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="field">
                    <label className="label">Company name</label>
                    <input className="input" value={entry.company_name} onChange={(e) => updateEntry(i, { company_name: e.target.value })} />
                  </div>
                  <div className="field">
                    <label className="label">Job title</label>
                    <input className="input" value={entry.job_title} onChange={(e) => updateEntry(i, { job_title: e.target.value })} />
                  </div>
                  <div className="field">
                    <label className="label">Employment type (optional)</label>
                    <input className="input" placeholder="e.g. Full-time, Contract" value={entry.employment_type} onChange={(e) => updateEntry(i, { employment_type: e.target.value })} />
                  </div>
                  <div className="field">
                    <label className="label">Work location</label>
                    <input className="input" value={entry.location} onChange={(e) => updateEntry(i, { location: e.target.value })} />
                  </div>
                  <div className="field">
                    <label className="label">Start date</label>
                    <input className="input" type="date" value={entry.start_date} onChange={(e) => updateEntry(i, { start_date: e.target.value })} />
                  </div>
                  <div className="field">
                    <label className="label">End date</label>
                    <input className="input" type="date" disabled={entry.is_current} value={entry.is_current ? "" : entry.end_date} onChange={(e) => updateEntry(i, { end_date: e.target.value })} />
                    <label className="mt-1.5 flex items-center gap-2 text-sm text-ink-600">
                      <input type="checkbox" className="h-4 w-4 rounded border-ink-300 text-brand-600 focus:ring-brand-500" checked={entry.is_current} onChange={(e) => updateEntry(i, { is_current: e.target.checked, end_date: e.target.checked ? "" : entry.end_date })} />
                      Currently working here
                    </label>
                  </div>
                  <div className="field">
                    <label className="label">Total experience</label>
                    <div className="flex gap-2">
                      <input className="input" type="number" min={0} placeholder="Years" value={entry.exp_years ?? ""} onChange={(e) => updateEntry(i, { exp_years: e.target.value ? Number(e.target.value) : "" })} />
                      <input className="input" type="number" min={0} max={11} placeholder="Months" value={entry.exp_months ?? ""} onChange={(e) => updateEntry(i, { exp_months: e.target.value ? Number(e.target.value) : "" })} />
                    </div>
                  </div>
                  <div className="field sm:col-span-2">
                    <label className="label">Job description / responsibilities (optional)</label>
                    <textarea className="input min-h-[80px]" value={entry.description} onChange={(e) => updateEntry(i, { description: e.target.value })} />
                  </div>
                </div>
              </div>
            ))}
            {form.work_experiences.length === 0 && <p className="text-sm text-ink-500">Add at least one company you've worked at.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
