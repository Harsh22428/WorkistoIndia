"use client";
import { CategoryMultiSelect, type JobCategoryOption } from "@/components/CategoryMultiSelect";

export interface JobTypeForm {
  experience_category_ids: number[];
  preferred_category_ids: number[];
}

// Step 3.5 — Job Type. Reuses the sector/category picker built for job
// categories done previously vs wanted next.
export function JobTypeStep({
  form,
  categories,
  onChange,
}: {
  form: JobTypeForm;
  categories: JobCategoryOption[];
  onChange: (patch: Partial<JobTypeForm>) => void;
}) {
  return (
    <div className="space-y-5">
      <CategoryMultiSelect
        label="Job types you've done before"
        help="Select the job categories you have work experience in."
        categories={categories}
        selectedIds={form.experience_category_ids}
        onChange={(ids) => onChange({ experience_category_ids: ids })}
      />
      <CategoryMultiSelect
        label="Job types you want to work"
        help="Select the job categories you're looking to work in next."
        categories={categories}
        selectedIds={form.preferred_category_ids}
        onChange={(ids) => onChange({ preferred_category_ids: ids })}
      />
    </div>
  );
}
