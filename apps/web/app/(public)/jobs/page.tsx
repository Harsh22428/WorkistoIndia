// Screen 2 — Job Search (with sector/category browsing)
"use client";
import { JoiningUrgencyField } from "@/components/JoiningUrgencyField";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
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
  { value: "walk_in", label: "🚶 Walk-in drives" },
];
const SORTS = [
  { value: "recent", label: "Most recent" },
  { value: "salary_desc", label: "Salary: high → low" },
  { value: "salary_asc", label: "Salary: low → high" },
  { value: "nearest", label: "📍 Nearest first" },
];

const RADIUS_OPTIONS = [
  { value: 5, label: "5 km" },
  { value: 10, label: "10 km" },
  { value: 25, label: "25 km" },
  { value: 50, label: "50 km" },
];

// Static color map (Tailwind needs static class names)
const SECTOR_COLORS: Record<string, string> = {
  blue: "bg-blue-100 text-blue-700 border-blue-300",
  orange: "bg-orange-100 text-orange-700 border-orange-300",
  purple: "bg-purple-100 text-purple-700 border-purple-300",
  yellow: "bg-yellow-100 text-yellow-700 border-yellow-300",
  red: "bg-red-100 text-red-700 border-red-300",
  pink: "bg-pink-100 text-pink-700 border-pink-300",
  green: "bg-green-100 text-green-700 border-green-300",
  indigo: "bg-indigo-100 text-indigo-700 border-indigo-300",
  teal: "bg-teal-100 text-teal-700 border-teal-300",
  stone: "bg-stone-100 text-stone-700 border-stone-300",
  amber: "bg-amber-100 text-amber-700 border-amber-300",
  violet: "bg-violet-100 text-violet-700 border-violet-300",
  slate: "bg-slate-100 text-slate-700 border-slate-300",
  rose: "bg-rose-100 text-rose-600 border-rose-300",
  sky: "bg-sky-100 text-sky-700 border-sky-300",
  lime: "bg-lime-100 text-lime-700 border-lime-300",
  fuchsia: "bg-fuchsia-100 text-fuchsia-700 border-fuchsia-300",
  cyan: "bg-cyan-100 text-cyan-700 border-cyan-300",
  gray: "bg-gray-100 text-gray-700 border-gray-300",
};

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
      <JoiningUrgencyField emptyLabel="Any" value={filters.joining_urgency} onChange={joining_urgency => setFilters({ ...filters, joining_urgency, page: 1 })} />
      <Button variant="ghost" size="sm" onClick={() => setFilters({ q: "", location: "", salary_min: "", experience: "", job_type: "", joining_urgency: "", sector: "", category: "", page: 1 })}>
        Clear all
      </Button>
    </div>
  );
}

export default function JobsPage() {
  const params = useSearchParams();
  const router = useRouter();
  const [filters, setFilters] = useState({
    q: params.get("q") ?? "",
    location: params.get("location") ?? "",
    salary_min: "",
    experience: "",
    job_type: "", joining_urgency: "",
    sector: params.get("sector") ?? "",
    category: params.get("category") ?? "",
    page: 1,
  });
  const [sort, setSort] = useState("recent");
  const [drawer, setDrawer] = useState(false);
  const [nearMe, setNearMe] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState(25);
  const [geoError, setGeoError] = useState("");

  // Sync URL params → filters on mount
  useEffect(() => {
    setFilters((f) => ({
      ...f,
      q: params.get("q") ?? f.q,
      sector: params.get("sector") ?? f.sector,
      category: params.get("category") ?? f.category,
    }));
  }, []);

  function toggleNearMe() {
    if (nearMe) {
      setNearMe(false);
      setUserCoords(null);
      setGeoError("");
      if (sort === "nearest") setSort("recent");
      return;
    }
    if (!navigator.geolocation) { setGeoError("Geolocation not supported by your browser."); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setNearMe(true);
        setSort("nearest");
        setGeoError("");
      },
      () => setGeoError("Location access denied. Please allow location in your browser."),
      { timeout: 8000 }
    );
  }

  const qs = new URLSearchParams(
    Object.entries({
      ...filters,
      sort,
      ...(nearMe && userCoords ? { lat: userCoords.lat, lng: userCoords.lng, radius_km: radiusKm } : {}),
    }).filter(([, v]) => v !== "" && v !== 0) as any
  ).toString();

  const { data, isLoading } = useQuery({ queryKey: ["jobs", qs], queryFn: () => api(`/api/jobs?${qs}`) });

  // Fetch all sectors for the grid
  const { data: sectorsData } = useQuery({ queryKey: ["sectors"], queryFn: () => api("/api/jobs/sectors") });
  const sectors: any[] = sectorsData?.sectors ?? [];

  // Fetch categories for the selected sector
  const { data: catsData } = useQuery({
    queryKey: ["sector-cats", filters.sector],
    queryFn: () => api(`/api/jobs/sectors/${filters.sector}/categories`),
    enabled: !!filters.sector,
  });
  const categories: any[] = catsData?.categories ?? [];

  const activeSector = sectors.find((s) => s.slug === filters.sector);

  const activeCount = [filters.q, filters.location, filters.salary_min, filters.experience, filters.job_type, filters.joining_urgency, filters.sector, filters.category].filter(Boolean).length;
  const total = data?.total ?? data?.jobs?.length ?? 0;

  function selectSector(slug: string) {
    setFilters({ ...filters, sector: filters.sector === slug ? "" : slug, category: "", page: 1 });
  }

  function selectCategory(slug: string) {
    setFilters({ ...filters, category: filters.category === slug ? "" : slug, page: 1 });
  }

  return (
    <Container className="py-6 md:py-10">

      {/* Sector icon strip */}
      <div className="mb-4">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-400">Browse by sector</div>
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          {sectors.length === 0
            ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10 w-28 shrink-0 rounded-xl" />)
            : sectors.map((s) => {
                const colorClass = SECTOR_COLORS[s.color_key] ?? SECTOR_COLORS.blue;
                const isActive = filters.sector === s.slug;
                return (
                  <button
                    key={s.slug}
                    onClick={() => selectSector(s.slug)}
                    className={`flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                      isActive
                        ? "border-brand bg-brand text-white shadow-pop"
                        : `${colorClass} hover:opacity-80`
                    }`}
                  >
                    <span className="text-base">{s.icon}</span>
                    <span>{s.name_en}</span>
                    {s.job_count > 0 && <span className={`rounded-full px-1.5 py-0.5 text-xs ${isActive ? "bg-white/20 text-white" : "bg-white/60"}`}>{s.job_count}</span>}
                  </button>
                );
              })}
        </div>

        {/* Category chips — shown when a sector is selected */}
        {filters.sector && categories.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c.slug}
                onClick={() => selectCategory(c.slug)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  filters.category === c.slug
                    ? "border-brand bg-brand text-white"
                    : "border-ink-200 bg-white text-ink-600 hover:border-brand hover:text-brand"
                }`}
              >
                {c.name_en}
                {c.job_count > 0 && <span className="ml-1 opacity-60">{c.job_count}</span>}
              </button>
            ))}
          </div>
        )}

        {/* Active breadcrumb */}
        {(filters.sector || filters.category) && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-ink-500">
            <Icon.Filter size={12} />
            {activeSector && <span className="font-medium text-ink-700">{activeSector.name_en}</span>}
            {filters.category && (
              <>
                <Icon.ChevronRight size={12} />
                <span className="font-medium text-ink-700">
                  {categories.find((c) => c.slug === filters.category)?.name_en ?? filters.category}
                </span>
              </>
            )}
            <button
              onClick={() => setFilters({ ...filters, sector: "", category: "", page: 1 })}
              className="ml-1 text-danger-600 hover:underline"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Page header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="strip-title">Jobs</div>
          <h1 className="mt-1">Browse open roles</h1>
          <p className="mt-1 text-sm text-ink-500">{total.toLocaleString("en-IN")} jobs match your filters</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleNearMe}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition ${
              nearMe
                ? "border-emerald-500 bg-emerald-50 text-emerald-700 shadow-sm"
                : "border-ink-200 bg-white text-ink-600 hover:border-emerald-400 hover:text-emerald-700"
            }`}
          >
            <Icon.MapPin size={15} />
            {nearMe ? "Near Me ✓" : "Near Me"}
          </button>
          {nearMe && (
            <select
              className="select w-24"
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
            >
              {RADIUS_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          )}
          <select className="select w-44" value={sort} onChange={(e) => setSort(e.target.value)}>
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <Button onClick={() => setDrawer(true)} variant="outline" leftIcon={<Icon.Filter size={16} />} className="lg:hidden">
            Filters {activeCount > 0 && <span className="badge-brand ml-1">{activeCount}</span>}
          </Button>
        </div>
        {geoError && <p className="mt-1 w-full text-xs text-danger-600">{geoError}</p>}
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
              action={<Button variant="primary" onClick={() => setFilters({ q: "", location: "", salary_min: "", experience: "", job_type: "", joining_urgency: "", sector: "", category: "", page: 1 })}>Reset filters</Button>}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {(data?.jobs ?? []).map((j: any) => (
                <JobCard key={j.id} job={{ ...j, company_name: j.employers?.company_name ?? j.company_name, distance_km: j.distance_km }} />
              ))}
            </div>
          )}
        </section>
      </div>

      <Drawer open={drawer} onClose={() => setDrawer(false)} side="bottom" title="Filters">
        <FilterPanel filters={filters} setFilters={setFilters} />
        <div className="mt-6 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setFilters({ q: "", location: "", salary_min: "", experience: "", job_type: "", joining_urgency: "", sector: "", category: "", page: 1 })}>Reset</Button>
          <Button className="flex-1" onClick={() => setDrawer(false)}>Apply</Button>
        </div>
      </Drawer>
    </Container>
  );
}
