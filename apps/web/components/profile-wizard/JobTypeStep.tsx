"use client";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { PreferredLocationsStep, type PreferredLocation } from "@/components/profile-wizard/PreferredLocationsStep";

export interface JobTypeForm {
  preferred_jobs: string[];
  preferred_locations: PreferredLocation[];
}

const MAX_PREFERRED_JOBS = 10;

// Step 4 — Job type & preferred locations. Free-text "preferred job" tags
// (the "worked before" categories picker was dropped — work history already
// lives in the Experience step) plus the preferred-locations picker, folded
// in from the old standalone Locations step.
export function JobTypeStep({
  form,
  onChange,
}: {
  form: JobTypeForm;
  onChange: (patch: Partial<JobTypeForm>) => void;
}) {
  const [jobInput, setJobInput] = useState("");
  const jobs = form.preferred_jobs;

  function addJob() {
    const v = jobInput.trim();
    if (!v) return;
    if (jobs.length >= MAX_PREFERRED_JOBS) return;
    // Case-insensitive dedupe so "Driver" and "driver" don't double up.
    if (jobs.some((j) => j.toLowerCase() === v.toLowerCase())) { setJobInput(""); return; }
    onChange({ preferred_jobs: [...jobs, v] });
    setJobInput("");
  }
  function removeJob(j: string) {
    onChange({ preferred_jobs: jobs.filter((x) => x !== j) });
  }

  return (
    <div className="space-y-6">
      <div className="field">
        <label className="label">Preferred Job</label>
        <p className="help mb-3">Type a job you'd like to do and press Enter. Add up to {MAX_PREFERRED_JOBS}.</p>
        <div className="flex gap-2">
          <input
            className="input flex-1"
            placeholder="e.g. Delivery Driver, Telecaller, Sales Executive"
            value={jobInput}
            maxLength={80}
            disabled={jobs.length >= MAX_PREFERRED_JOBS}
            onChange={(e) => setJobInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addJob(); } }}
          />
          <Button type="button" onClick={addJob} disabled={!jobInput.trim() || jobs.length >= MAX_PREFERRED_JOBS} leftIcon={<Icon.Plus size={14} />}>Add</Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {jobs.map((j) => (
            <span key={j} className="chip">
              {j}
              <button type="button" onClick={() => removeJob(j)} className="ml-1 text-ink-400 hover:text-danger-600" aria-label={`Remove ${j}`}><Icon.X size={12} /></button>
            </span>
          ))}
          {jobs.length === 0 && <p className="text-sm text-ink-500">No preferred jobs yet — add a few above.</p>}
        </div>
        {jobs.length >= MAX_PREFERRED_JOBS && <p className="help mt-2">You've reached the limit of {MAX_PREFERRED_JOBS} preferred jobs.</p>}
      </div>

      <div className="field">
        <label className="label">Preferred job locations</label>
        <PreferredLocationsStep
          locations={form.preferred_locations}
          onChange={(preferred_locations) => onChange({ preferred_locations })}
        />
      </div>
    </div>
  );
}
