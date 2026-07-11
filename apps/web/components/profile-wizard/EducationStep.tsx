"use client";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";

export interface AdditionalEducationEntry {
  course_name: string;
  institute_name: string;
  completion_year?: number | "";
}

export interface EducationForm {
  highest_qualification: string;
  branch_specialization: string;
  college_name: string;
  additional_education: AdditionalEducationEntry[];
}

const EMPTY_ENTRY: AdditionalEducationEntry = { course_name: "", institute_name: "", completion_year: "" };

// Step 2 — Education Details. Highest qualification is a single set of
// fields; "Additional Education" (diplomas, certifications, etc.) is
// free-form and repeatable — candidates add as many entries as apply.
export function EducationStep({
  form,
  onChange,
}: {
  form: EducationForm;
  onChange: (patch: Partial<EducationForm>) => void;
}) {
  function addEntry() {
    onChange({ additional_education: [...form.additional_education, { ...EMPTY_ENTRY }] });
  }
  function updateEntry(i: number, patch: Partial<AdditionalEducationEntry>) {
    const next = form.additional_education.map((e, idx) => (idx === i ? { ...e, ...patch } : e));
    onChange({ additional_education: next });
  }
  function removeEntry(i: number) {
    onChange({ additional_education: form.additional_education.filter((_, idx) => idx !== i) });
  }

  return (
    <div className="space-y-5">
      <div className="field">
        <label className="label">Highest qualification</label>
        <input className="input" placeholder="e.g. B.Tech, 12th Pass, Diploma" value={form.highest_qualification} onChange={(e) => onChange({ highest_qualification: e.target.value })} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="field">
          <label className="label">Branch / Specialization</label>
          <input className="input" placeholder="e.g. Computer Science" value={form.branch_specialization} onChange={(e) => onChange({ branch_specialization: e.target.value })} />
        </div>
        <div className="field">
          <label className="label">College / University name</label>
          <input className="input" value={form.college_name} onChange={(e) => onChange({ college_name: e.target.value })} />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label className="label mb-0">Additional education</label>
          <Button type="button" variant="ghost" size="sm" onClick={addEntry} leftIcon={<Icon.Plus size={14} />}>Add entry</Button>
        </div>
        <p className="help">Diplomas, certifications, or professional courses.</p>

        <div className="mt-3 space-y-3">
          {form.additional_education.map((entry, i) => (
            <div key={i} className="rounded-2xl border border-ink-100 bg-ink-50 p-3">
              <div className="grid gap-2 sm:grid-cols-[1fr_1fr_120px_auto] sm:items-end">
                <div className="field">
                  <label className="label">Course name</label>
                  <input className="input" value={entry.course_name} onChange={(e) => updateEntry(i, { course_name: e.target.value })} />
                </div>
                <div className="field">
                  <label className="label">Institute name</label>
                  <input className="input" value={entry.institute_name} onChange={(e) => updateEntry(i, { institute_name: e.target.value })} />
                </div>
                <div className="field">
                  <label className="label">Year (optional)</label>
                  <input className="input" type="number" min={1950} max={2100} value={entry.completion_year ?? ""} onChange={(e) => updateEntry(i, { completion_year: e.target.value ? Number(e.target.value) : "" })} />
                </div>
                <button type="button" onClick={() => removeEntry(i)} className="btn-icon btn-outline" aria-label="Remove entry"><Icon.X size={14} /></button>
              </div>
            </div>
          ))}
          {form.additional_education.length === 0 && <p className="text-sm text-ink-500">No additional education added.</p>}
        </div>
      </div>
    </div>
  );
}
