"use client";
import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

export interface JobCategoryOption {
  id: number;
  slug: string;
  name_en: string;
  name_hi?: string | null;
  sector_id: number | null;
  sector_slug: string | null;
  sector_name: string | null;
}

// Reusable sector -> category picker for the candidate "job type" fields
// (job types done previously / job types wanted). Mirrors the sector/category
// dropdown UX on employer/post-job, but scoped down to a two-step select +
// chip list since the candidate is picking several categories, not one.
export function CategoryMultiSelect({
  label,
  help,
  categories,
  selectedIds,
  onChange,
}: {
  label: string;
  help?: string;
  categories: JobCategoryOption[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
}) {
  const [sectorSlug, setSectorSlug] = useState("");
  const [categorySlug, setCategorySlug] = useState("");

  const sectors = Array.from(
    new Map(categories.map((c) => [c.sector_slug, { slug: c.sector_slug, name: c.sector_name }])).values(),
  ).filter((s) => s.slug);

  const categoriesForSector = categories.filter((c) => c.sector_slug === sectorSlug);
  const byId = new Map(categories.map((c) => [c.id, c]));

  function addCategory(slug: string) {
    const cat = categories.find((c) => c.slug === slug);
    if (!cat || selectedIds.includes(cat.id)) return;
    onChange([...selectedIds, cat.id]);
    setCategorySlug("");
  }
  function removeCategory(id: number) {
    onChange(selectedIds.filter((x) => x !== id));
  }

  return (
    <div className="field">
      <label className="label">{label}</label>
      {help && <p className="help">{help}</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        <select
          className="input"
          value={sectorSlug}
          onChange={(e) => { setSectorSlug(e.target.value); setCategorySlug(""); }}
        >
          <option value="">— Select sector —</option>
          {sectors.map((s) => (
            <option key={s.slug} value={s.slug!}>{s.name}</option>
          ))}
        </select>
        <select
          className="input"
          value={categorySlug}
          disabled={!sectorSlug || categoriesForSector.length === 0}
          onChange={(e) => addCategory(e.target.value)}
        >
          <option value="">— Select job type —</option>
          {categoriesForSector.map((c) => (
            <option key={c.slug} value={c.slug} disabled={selectedIds.includes(c.id)}>{c.name_en}</option>
          ))}
        </select>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {selectedIds.map((id) => {
          const cat = byId.get(id);
          return (
            <span key={id} className="chip">
              {cat?.name_en ?? `#${id}`}
              <button type="button" onClick={() => removeCategory(id)} className="ml-1 text-ink-400 hover:text-danger-600" aria-label={`Remove ${cat?.name_en ?? id}`}>
                <Icon.X size={12} />
              </button>
            </span>
          );
        })}
        {selectedIds.length === 0 && <p className="text-sm text-ink-500">None added yet — pick a sector and job type above.</p>}
      </div>
    </div>
  );
}
