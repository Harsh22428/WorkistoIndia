// Screen 2 — Job Search
"use client";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { Container } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { JobCard } from "@/components/ui/JobCard";
import { Drawer } from "@/components/ui/Drawer";
import { Skeleton, EmptyState } from "@/components/ui/Section";

const JOB_TYPES = [
  { value: "", label: "Any type" },
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "contract", label: "Contract" },
  { value: "internship", label: "Internship" },
];
const SORTS = [
  { value: "recent", label: "Most recent" },
  { value: "salary_desc", label: "Salary: high → low" },
  { value: "salary_asc", label: "Salary: low → high" },
];

function FilterPanel({ filters, setFilters }: any) {
  return (
    <div className="space-y-4">
      <div className="field">
        <label className="label">Keyword</label>
        <div className="relative">
          <Icon.Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
          <input className="input pl-10" placeholder="Job title or skill" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })} />
        </div>
      </div>
      <div className="field">
        <label className="label">Location</label>
        <div className="relative">
          <Icon.MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
          <input className="input pl-10" placeholder="City, state" value={filters.location} onChange={(e) => setFilters({ ...filters, location: e.target.value, page: 1 })} />
        </div>
      </div>
      <div className="field">
        <label className="label">Min salary (₹/year)</label>
        <input className="input" type="number" placeholder="200000" value={filters.salary_min} onChange={(e) => setFilters({ ...filters, salary_min: e.target.value, page: 1 })} />
      </div>
      <div className="field">
        <label className="label">Min experience (yrs)</label>
        <input className="input" type="number" placeholder="0" value={filters.experience} onChange={(e) => setFilters({ ...filters, experience: e.target.value, page: 1 })} />
      </div>
      <div className="field">
        <label className="label">Job type</label>
        <div className="grid grid-cols-2 gap-2">
          {JOB_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setFilters({ ...filters, job_type: t.value, page: 1 })}
              className={filters.job_type === t.value ? "chip-active" : "chip"}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <Button variant="ghost" size="sm" onClick={() => setFilters({ q: "", location: "", salary_min: "", experience: "", job_type: "", page: 1 })}>
        Clear all
      </Button>
    </div>
  );
}

export default function JobsPage() {
  const params = useSearchParams();
  const [filters, setFilters] = useState({
    q: params.get("q") ?? "",
    location: params.get("location") ?? "",
    salary_min: "",
    experience: "",
    job_type: "",
    page: 1,
  });
  const [sort, setSort] = useState("recent");
  const [drawer, setDrawer] = useState(false);
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== "" && v !== 0) as any).toString();
  const { data, isLoading } = useQuery({ queryKey: ["jobs", qs], queryFn: () => api(`/api/jobs?${qs}`) });

  const activeCount = [filters.q, filters.location, filters.salary_min, filters.experience, filters.job_type].filter(Boolean).length;
  const total = data?.total ?? data?.jobs?.length ?? 0;

  return (
    <Container className="py-6 md:py-10">
      {/* Page header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="strip-title">Jobs</div>
          <h1 className="mt-1">Browse open roles</h1>
          <p className="mt-1 text-sm text-ink-500">{total.toLocaleString("en-IN")} jobs match your filters</p>
        </div>
        <div className="flex items-center gap-2">
          <select className="select w-40" value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <Button onClick={() => setDrawer(true)} variant="outline" leftIcon={<Icon.Filter size={16} />} className="lg:hidden">
            Filters {activeCount > 0 && <span className="badge-brand ml-1">{activeCount}</span>}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside className="hidden h-fit lg:sticky lg:top-20 lg:block">
          <div className="card">
            <div className="mb-3 flex items-center justify-between">
              <div className="font-display text-base font-semibold">Filters</div>
              {activeCount > 0 && <span className="badge-brand">{activeCount} active</span>}
            </div>
            <FilterPanel filters={filters} setFilters={setFilters} />
          </div>
        </aside>

        <section>
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="card space-y-3">
                  <div className="flex items-center gap-3"><Skeleton className="h-12 w-12 rounded-xl"/><div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3"/><Skeleton className="h-3 w-1/2"/></div></div>
                  <Skeleton className="h-3 w-full"/><Skeleton className="h-8 w-1/2"/>
                </div>
              ))}
            </div>
          ) : (data?.jobs ?? []).length === 0 ? (
            <EmptyState
              icon={<Icon.Search />}
              title="No jobs match your filters"
              description="Try removing a filter or broadening your search."
              action={<Button variant="primary" onClick={() => setFilters({ q: "", location: "", salary_min: "", experience: "", job_type: "", page: 1 })}>Reset filters</Button>}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {(data?.jobs ?? []).map((j: any) => (
                <JobCard key={j.id} job={{ ...j, company_name: j.employers?.company_name ?? j.company_name }} />
              ))}
            </div>
          )}
        </section>
      </div>

      <Drawer open={drawer} onClose={() => setDrawer(false)} side="bottom" title="Filters">
        <FilterPanel filters={filters} setFilters={setFilters} />
        <div className="mt-6 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setFilters({ q: "", location: "", salary_min: "", experience: "", job_type: "", page: 1 })}>Reset</Button>
          <Button className="flex-1" onClick={() => setDrawer(false)}>Apply</Button>
        </div>
      </Drawer>
    </Container>
  );
}
