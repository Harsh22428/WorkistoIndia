// Screen 18 — Post Job (with Sector → Category → Role picker)
"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { RemoteJobFields } from "@/components/RemoteJobFields";
import { joiningLabels, type JoiningUrgency, contractFacts, remoteFields } from "@workisto/shared";
import { JoiningUrgencyField } from "@/components/JoiningUrgencyField";
import { ContractFields } from "@/components/ContractFields";
import { ScreeningQuestionsEditor } from "@/components/ScreeningQuestionsEditor";
import { usePaymentFlow } from "@/hooks/usePaymentFlow";
import { StateCityFields } from "@/components/StateCityFields";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PriceCard } from "@/components/ui/PriceCard";
import { Icon } from "@/components/ui/Icon";

const TIER_ORDER = ["free", "basic", "standard", "most_popular", "smart", "corporate", "assisted"];

const JOB_TYPES = [
  { v: "full_time", l: "Full-time" },
  { v: "part_time", l: "Part-time" },
  { v: "contract", l: "Contract" },
  { v: "internship", l: "Internship" },
  { v: "walk_in", l: "🚶 Walk-in Drive" },
];

const WORK_MODES = [
  { v: "onsite", l: "On-site", icon: "🏢" },
  { v: "wfh", l: "Work from home", icon: "🏠" },
  { v: "hybrid", l: "Hybrid", icon: "🔀" },
];

const EXPERIENCE_TYPES = [
  { v: "fresher", l: "Fresher" },
  { v: "experienced", l: "Experienced" },
  { v: "both", l: "Both" },
];

const DEPOSIT_TIMINGS = [
  { v: "before_joining", l: "Before joining" },
  { v: "at_joining", l: "At the time of joining" },
  { v: "after_joining", l: "After joining" },
];

const WEEKLY_OFF_OPTIONS = ["Sunday", "Saturday", "Sunday + alternate Saturday", "Rotational", "No fixed off"];

const BENEFIT_PRESETS = ["Food", "Accommodation / Stay", "Insurance", "Travel allowance", "PF & ESI", "Performance bonus", "Paid leave"];
const REQUIREMENT_PRESETS = ["Aadhaar card", "PAN card", "Passport photos", "Educational certificates", "Experience letter", "Bank passbook"];

// Vacancy dropdown — single openings up to 10, then a few common bulk steps.
const VACANCY_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 25, 30, 50, 100];

export default function PostJob() {
  const router = useRouter();
  const qc = useQueryClient();
  const { pay, qrModal } = usePaymentFlow();
  const ent = useQuery({ queryKey: ["emp-entitlements"], queryFn: () => api("/api/employer/entitlements") });
  const unlimitedPosts = !!ent.data?.unlimited_posts;
  const jobsLeft = unlimitedPosts ? Infinity : (ent.data?.job_posts_remaining ?? 0);
  const planExpired = !!ent.data?.plan_expired;
  // Can publish right now if the plan is live and there's posting capacity.
  const canPost = !planExpired && (unlimitedPosts || jobsLeft > 0);

  // "Buy a plan for better job posting" interstitial — shown when the employer
  // tries to publish without posting capacity. Form state stays intact behind it.
  // `plansMode` distinguishes the two entry points: "publish" auto-publishes the
  // filled job after a plan is acquired; "explore" (the button above the form)
  // just activates the plan so the employer can buy before filling anything in.
  const [showPlans, setShowPlans] = useState(false);
  const [plansMode, setPlansMode] = useState<"publish" | "explore">("publish");
  const plansQ = useQuery({
    queryKey: ["emp-plans"], queryFn: () => api("/api/plans?plan_type=employer"), enabled: showPlans,
  });

  const [f, setF] = useState<any>({
    job_title: "", job_description: "", screening_questions: [],
    salary_min: 0, salary_max: 0, salary_period: "monthly",
    experience_type: "experienced",
    exp_min_years: 0, exp_min_months: 0, exp_max_years: 0, exp_max_months: 0,
    skills_required: [] as string[],
    // Precise location
    area_address: "", city: "", state: "",
    job_type: "full_time",
    vacancies: 1, work_mode: "onsite",
    benefits: [] as string[],
    shift_start: "", shift_end: "", working_days: "", weekly_off: "",
    joining_requirements: [] as string[],
    has_deposit: false, deposit_amount: 0, deposit_reason: "", deposit_timing: "",
    sector_id: null, category_id: null,
    walkin_start_date: "", walkin_end_date: "", walkin_start_time: "",
    walkin_end_time: "", walkin_venue: "", walkin_contact_name: "", walkin_contact_phone: "",
  });
  const [preview, setPreview] = useState(false);
  const sending = useRef(false);
  const previewTitle = useRef<HTMLHeadingElement>(null);
  const reviewButton = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (preview) previewTitle.current?.focus();
  }, [preview]);
  const [err, setErr] = useState("");
  const [skillInput, setSkillInput] = useState("");
  const [reqInput, setReqInput] = useState("");

  // Add one or more skills as chips. Splitting on commas keeps paste ("a, b, c")
  // working and matches what employers expect from the old comma field.
  function addSkill() {
    const parts = skillInput.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) return;
    setF((prev: any) => {
      const existing: string[] = Array.isArray(prev.skills_required) ? prev.skills_required : [];
      return { ...prev, skills_required: Array.from(new Set([...existing, ...parts])) };
    });
    setSkillInput("");
  }
  function removeSkill(s: string) {
    setF((prev: any) => ({ ...prev, skills_required: (prev.skills_required as string[]).filter((x) => x !== s) }));
  }

  // Generic toggle for chip-style multi-selects (benefits, joining requirements).
  function toggleInList(key: string, value: string) {
    setF((prev: any) => {
      const list: string[] = Array.isArray(prev[key]) ? prev[key] : [];
      return { ...prev, [key]: list.includes(value) ? list.filter((x) => x !== value) : [...list, value] };
    });
  }
  function addRequirement() {
    const parts = reqInput.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) return;
    setF((prev: any) => {
      const existing: string[] = Array.isArray(prev.joining_requirements) ? prev.joining_requirements : [];
      return { ...prev, joining_requirements: Array.from(new Set([...existing, ...parts])) };
    });
    setReqInput("");
  }

  // Sector / category / role state
  const [selectedSectorSlug, setSelectedSectorSlug] = useState("");
  const [selectedCategorySlug, setSelectedCategorySlug] = useState("");
  const [roleSuggestions, setRoleSuggestions] = useState<any[]>([]);
  const [showRoleSuggestions, setShowRoleSuggestions] = useState(false);

  const { data: sectorsData } = useQuery({
    queryKey: ["sectors"],
    queryFn: () => api("/api/jobs/sectors"),
  });
  const sectors: any[] = sectorsData?.sectors ?? [];

  const { data: catsData } = useQuery({
    queryKey: ["sector-cats", selectedSectorSlug],
    queryFn: () => api(`/api/jobs/sectors/${selectedSectorSlug}/categories`),
    enabled: !!selectedSectorSlug,
  });
  const categories: any[] = catsData?.categories ?? [];

  const { data: rolesData } = useQuery({
    queryKey: ["cat-roles", selectedCategorySlug],
    queryFn: () => api(`/api/jobs/categories/${selectedCategorySlug}/roles`),
    enabled: !!selectedCategorySlug,
  });

  useEffect(() => {
    if (rolesData?.roles) setRoleSuggestions(rolesData.roles);
  }, [rolesData]);

  // Keyword-driven role search across the whole taxonomy — active only when the
  // employer hasn't narrowed to a category yet. Lets them just type a title
  // ("sales", "driver", "developer") and get matching roles; picking one also
  // auto-fills the sector + category. Debounced so we don't hit the API on
  // every keystroke.
  const [debouncedTitle, setDebouncedTitle] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebouncedTitle(f.job_title.trim()), 300);
    return () => clearTimeout(t);
  }, [f.job_title]);

  const keywordSearchEnabled = !selectedCategorySlug && debouncedTitle.length >= 2;
  const { data: keywordRolesData } = useQuery({
    queryKey: ["role-search", debouncedTitle],
    queryFn: () => api(`/api/jobs/roles/search?q=${encodeURIComponent(debouncedTitle)}`),
    enabled: keywordSearchEnabled,
  });

  // When no category is picked, drive the dropdown from keyword-search results
  // and open it so matches are visible as the employer types.
  useEffect(() => {
    if (keywordSearchEnabled && keywordRolesData?.roles) {
      setRoleSuggestions(keywordRolesData.roles);
      if (keywordRolesData.roles.length > 0) setShowRoleSuggestions(true);
    }
  }, [keywordSearchEnabled, keywordRolesData]);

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

  // Apply a picked role. Keyword-search hits carry their parent sector/category,
  // so selecting one also classifies the job (sets the Sector + Category
  // dropdowns and the sector_id/category_id sent to the API). Category-scoped
  // hits have no sector/category fields, so only the title is filled.
  function applyRoleSuggestion(role: any) {
    const next: any = { ...f, job_title: role.title_en };
    if (role.sector_id && role.category_id) {
      next.sector_id = role.sector_id;
      next.category_id = role.category_id;
    }
    setF(next);
    if (role.sector_slug) setSelectedSectorSlug(role.sector_slug);
    if (role.category_slug) setSelectedCategorySlug(role.category_slug);
    setShowRoleSuggestions(false);
  }

  // Build the API payload from form state: compose the legacy `location` string
  // (keeps search/geocode working), fold experience years+months into months,
  // and null-out deposit fields when no deposit is charged.
  function buildPayload() {
    const isFresher = f.experience_type === "fresher";
    const expMinMonths = isFresher ? 0 : Number(f.exp_min_years || 0) * 12 + Number(f.exp_min_months || 0);
    const expMaxRaw = Number(f.exp_max_years || 0) * 12 + Number(f.exp_max_months || 0);
    const expMaxMonths = isFresher ? 0 : (expMaxRaw > 0 ? expMaxRaw : null);
    const location = [f.area_address, f.city, f.state].map((p) => String(p || "").trim()).filter(Boolean).join(", ");
    return {
      ...f,
      remote_details: f.work_mode === "wfh" ? f.remote_details : null,
      contract_terms: f.job_type === "contract" ? f.contract_terms : null,
      screening_questions: f.job_type === "walk_in" ? [] : f.screening_questions,
      location,
      salary_min: Number(f.salary_min) || 0,
      salary_max: Number(f.salary_max) || 0,
      vacancies: Number(f.vacancies) || 1,
      experience_min_months: expMinMonths,
      experience_max_months: expMaxMonths,
      // Legacy years field, derived from the min of the new range (used by search filters).
      experience_required: Math.min(60, Math.floor(expMinMonths / 12)),
      has_deposit: !!f.has_deposit,
      deposit_amount: f.has_deposit ? (Number(f.deposit_amount) || 0) : null,
      deposit_reason: f.has_deposit ? (f.deposit_reason || null) : null,
      deposit_timing: f.has_deposit ? (f.deposit_timing || null) : null,
      skills_required: Array.isArray(f.skills_required)
        ? f.skills_required
        : String(f.skills_required).split(",").map((s: string) => s.trim()).filter(Boolean),
    };
  }

  const post = useMutation({
    mutationFn: () => api("/api/employer/post-job", {
      method: "POST",
      body: JSON.stringify(buildPayload()),
    }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["emp-entitlements"] }); void qc.invalidateQueries({ queryKey: ["emp-jobs"] }); router.push("/employer/jobs?posted=1"); },
    onError: (e: any) => { sending.current = false; setErr(apiErrorMessage(e)); },
  });

  // After a plan is acquired from the interstitial, refresh entitlements and
  // close it. In "publish" mode we also publish the (still-filled) job right
  // away; in "explore" mode we just leave the employer on the form with their
  // freshly-bought plan ready to use.
  async function afterPlanAcquired() {
    const mode = plansMode;
    await qc.invalidateQueries({ queryKey: ["emp-entitlements"] });
    setShowPlans(false);
    setErr("");
    if (mode === "publish") sendPost();
  }

  const activateFree = useMutation({
    mutationFn: (plan_id: number) => api("/api/employer/activate-free-plan", { method: "POST", body: JSON.stringify({ plan_id }) }),
    onSuccess: afterPlanAcquired,
    onError: (e: any) => setErr(apiErrorMessage(e)),
  });

  function buyPlan(p: any) {
    if (p.is_contact_sales) { location.href = "/contact?side=employer"; return; }
    if (Number(p.price) === 0) { activateFree.mutate(p.id); return; }
    pay(
      { plan_id: p.id, payment_type: "plan_subscription" },
      { onSuccess: () => { afterPlanAcquired(); }, onError: (m) => setErr(m) },
    );
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!Array.isArray(f.skills_required) || f.skills_required.length === 0) {
      setErr("Add at least one required skill.");
      return;
    }
    if (!String(f.city).trim() || !String(f.state).trim()) {
      setErr("Add the job's city and state.");
      return;
    }
    if (f.has_deposit && (!Number(f.deposit_amount) || !f.deposit_timing)) {
      setErr("For a security deposit, enter the amount and when it's collected.");
      return;
    }
    setErr("");
    setPreview(true);
  }

  function sendPost() {
    if (sending.current) return;
    sending.current = true;
    post.mutate();
  }

  function confirmPost() {
    setErr("");
    // No posting capacity (no plan / out of posts / expired) → surface the
    // "Buy a plan" step. The filled form stays intact behind it.
    if (!canPost) { setPlansMode("publish"); setShowPlans(true); return; }
    sendPost();
  }

  const salaryUnit = f.salary_period === "yearly" ? "₹/yr" : f.salary_period === "daily" ? "₹/day" : "₹/month";
  const benefits: string[] = Array.isArray(f.benefits) ? f.benefits : [];
  const requirements: string[] = Array.isArray(f.joining_requirements) ? f.joining_requirements : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      {preview && <section className="lg:col-span-2 mx-auto w-full max-w-3xl">
        <Card>
          <h1 className="text-2xl font-bold" tabIndex={-1} ref={previewTitle}>Candidate preview</h1>
          <article className="my-5 space-y-4 rounded-xl border border-ink-200 p-5">
            <h2 className="break-words text-xl font-semibold">{f.job_title}</h2>
            <p>{[f.area_address, f.city, f.state].filter(Boolean).join(", ")}</p>
            <dl className="grid gap-3 sm:grid-cols-2">
              {[
                ["Salary", [f.salary_min, f.salary_max].some(Number) ? `INR ${Number(f.salary_min).toLocaleString("en-IN")} - INR ${Number(f.salary_max).toLocaleString("en-IN")} / ${f.salary_period === "yearly" ? "year" : f.salary_period === "daily" ? "day" : "month"}` : "Unspecified"],
                ["Joining urgency", joiningLabels[f.joining_urgency as JoiningUrgency]?.en],
                ["Job type", JOB_TYPES.find(t => t.v === f.job_type)?.l],
                ["Work mode", WORK_MODES.find(t => t.v === f.work_mode)?.l],
                ["Experience", EXPERIENCE_TYPES.find(t => t.v === f.experience_type)?.l],
                ...(f.work_mode === "wfh" && f.remote_details ? remoteFields(f.remote_details).map(({ key, label }) => [label, f.remote_details[key]]) : []),
                ["Openings", f.vacancies],
                ["Shift", [f.shift_start, f.shift_end].filter(Boolean).join(" - ")],
                ["Working days", f.working_days],
                ["Weekly off", f.weekly_off],
                ["Required skills", f.skills_required.join(", ")],
                ["Benefits", benefits.join(", ")],
                ["Joining requirements", requirements.join(", ")],
                ["Security deposit", f.has_deposit ? [`INR ${f.deposit_amount}`, DEPOSIT_TIMINGS.find(t => t.v === f.deposit_timing)?.l, f.deposit_reason].filter(Boolean).join(" - ") : ""],
                ...(f.job_type === "contract" && f.contract_terms ? contractFacts(f.contract_terms) : []),
                ...(f.job_type === "walk_in" ? [
                  ["Walk-in dates", [f.walkin_start_date, f.walkin_end_date].filter(Boolean).join(" - ")],
                  ["Walk-in hours", [f.walkin_start_time, f.walkin_end_time].filter(Boolean).join(" - ")],
                  ["Venue", f.walkin_venue],
                  ["Contact", [f.walkin_contact_name, f.walkin_contact_phone].filter(Boolean).join(" - ")],
                ] : []),
              ].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt className="text-sm text-ink-600">{label}</dt><dd className="break-words">{value}</dd></div>)}
            </dl>
            <p className="whitespace-pre-wrap break-words">{f.job_description}</p>
            {f.job_type !== "walk_in" && f.screening_questions.length > 0 && <div><h3 className="font-semibold">Application questions</h3>
              <ol className="list-decimal pl-5">{f.screening_questions.map((q: { id: string; prompt: string; required: boolean }) => <li key={q.id}>{q.prompt} ({q.required ? "required" : "optional"})</li>)}</ol>
            </div>}
          </article>
          {err && <p role="alert" className="mb-3 text-danger-600">{err}</p>}
          <div className="flex flex-wrap gap-3">
            <Button type="button" loading={post.isPending} disabled={post.isSuccess || ent.isLoading} onClick={confirmPost}>{canPost ? "Submit job for approval" : "Choose a plan to submit"}</Button>
            <Button type="button" variant="outline" disabled={post.isPending || post.isSuccess} onClick={() => { setPreview(false); setErr(""); requestAnimationFrame(() => reviewButton.current?.querySelector("button")?.focus()); }}>Edit details</Button>
          </div>
        </Card>
      </section>}
      <div className={preview ? "hidden" : "contents"}>
      {/* Explore plans — lets employers buy a plan up-front, before filling in
          the job. Spans both columns so it sits above the form + sidebar. */}
      <div className="lg:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 p-4 md:p-5">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand text-white"><Icon.Wallet size={18} /></div>
          <div>
            <div className="font-semibold text-ink-900">Buy a plan before you post</div>
            <p className="text-sm text-ink-600">
              {canPost
                ? "You're ready to post. Explore plans anytime to add more posts or upgrade."
                : "You can choose your plan after reviewing the job."}
            </p>
          </div>
        </div>
        <Button type="button" variant="outline" leftIcon={<Icon.Wallet size={16} />} onClick={() => { setPlansMode("explore"); setShowPlans(true); }}>
          Explore plans
        </Button>
      </div>

      <Card>
        <CardHeader
          title="Post a job"
          description={canPost
            ? "Uses 1 job post from your plan. Goes live after admin approval — usually within an hour."
            : "Fill in the details — you'll pick a plan before it publishes. Goes live after admin approval."}
        />
        <form className="space-y-5" onSubmit={onSubmit}>

          {/* Sector → Category picker */}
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
              <select
                className="select"
                value={selectedCategorySlug}
                onChange={handleCategoryChange}
                disabled={!selectedSectorSlug || categories.length === 0}
              >
                <option value="">— Select category —</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name_en}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Job title with role autocomplete */}
          <div className="field relative">
            <label className="label">Job title <span className="text-danger-600">*</span></label>
            <input
              className="input"
              placeholder="e.g. Sales Executive — Pune"
              required
              minLength={3}
              value={f.job_title}
              onChange={(e) => setF({ ...f, job_title: e.target.value })}
              onFocus={() => setShowRoleSuggestions(roleSuggestions.length > 0)}
              onBlur={() => setTimeout(() => setShowRoleSuggestions(false), 150)}
              autoComplete="off"
            />
            {showRoleSuggestions && (() => {
              // Two sources feed the same dropdown:
              //  • keyword mode (no category picked) — results are already
              //    filtered server-side by the typed text, so show them as-is.
              //  • category mode — the full category role list is loaded, so
              //    filter it locally as the employer types.
              const list = keywordSearchEnabled
                ? roleSuggestions
                : roleSuggestions.filter((r) => !f.job_title || r.title_en.toLowerCase().includes(f.job_title.toLowerCase()));
              if (list.length === 0) return null;
              return (
                <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-ink-200 bg-white shadow-pop">
                  {list.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className="flex w-full items-start gap-2 px-4 py-2.5 text-left text-sm hover:bg-brand-50 hover:text-brand-700"
                      onMouseDown={() => applyRoleSuggestion(r)}
                    >
                      <Icon.Briefcase size={14} className="mt-0.5 shrink-0 text-ink-400" />
                      <span className="min-w-0">
                        <span className="block truncate">{r.title_en}</span>
                        {r.sector_name && r.category_name && (
                          <span className="block truncate text-xs text-ink-400">
                            {r.sector_name} › {r.category_name}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })()}
            {selectedCategorySlug && roleSuggestions.length > 0 && (
              <p className="help">
                <button type="button" onClick={() => setShowRoleSuggestions(true)} className="link">
                  {roleSuggestions.length} role suggestions available ↓
                </button>
              </p>
            )}
          </div>

          <div className="field">
            <label className="label">Description <span className="text-danger-600">*</span></label>
            <textarea className="textarea" rows={6} placeholder="What will the candidate do? Who's the ideal fit?" required minLength={20} value={f.job_description} onChange={(e) => setF({ ...f, job_description: e.target.value })} />
            <p className="help">At least 20 characters — describe the role, responsibilities, and ideal candidate.</p>
          </div>

          {f.work_mode === "wfh" && <RemoteJobFields value={f.remote_details ?? {}} onChange={remote_details => setF({ ...f, remote_details })} />}
          {f.job_type !== "walk_in" && <ScreeningQuestionsEditor questions={f.screening_questions} onChange={(screening_questions) => setF({ ...f, screening_questions })} />}

          {/* Openings & work mode */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field">
              <label className="label">Number of vacancies</label>
              <select className="select" value={f.vacancies} onChange={(e) => setF({ ...f, vacancies: Number(e.target.value) })}>
                {VACANCY_OPTIONS.map((n) => (
                  <option key={n} value={n}>{n === 100 ? "100+" : n}{n === 1 ? " opening" : " openings"}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label">Work location type</label>
              <div className="flex flex-wrap gap-2">
                {WORK_MODES.map((m) => (
                  <button key={m.v} type="button" onClick={() => setF({ ...f, work_mode: m.v })} className={f.work_mode === m.v ? "chip-active" : "chip"}>
                    <span className="mr-1">{m.icon}</span>{m.l}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Precise location */}
          <div className="rounded-2xl border border-ink-100 bg-ink-50/40 p-4 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-700">
              <Icon.MapPin size={16} className="text-brand" /> Job location
            </div>
            <div className="field">
              <label className="label">Area / locality <span className="text-ink-400">(optional)</span></label>
              <input className="input" value={f.area_address} onChange={(e) => setF({ ...f, area_address: e.target.value })} placeholder="e.g. Sector 18, near Metro Station" />
            </div>
            <StateCityFields
              state={f.state}
              city={f.city}
              onChange={({ state, city }) => setF({ ...f, state, city })}
              datalistId="india-districts"
              required
            />
          </div>

          {/* Salary (monthly by default) */}
          <div className="field">
            <div className="flex items-center justify-between">
              <label className="label mb-0">Salary</label>
              <div className="flex gap-1.5">
                {[{ v: "monthly", l: "Monthly" }, f.job_type === "contract" ? { v: "daily", l: "Daily" } : { v: "yearly", l: "Yearly" }].map((p) => (
                  <button key={p.v} type="button" onClick={() => setF({ ...f, salary_period: p.v })} className={`rounded-full px-3 py-1 text-xs font-semibold ${f.salary_period === p.v ? "bg-brand text-white" : "bg-ink-100 text-ink-600"}`}>{p.l}</button>
                ))}
              </div>
            </div>
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <div className="field">
                <label className="label">Minimum ({salaryUnit})</label>
                <input className="input" type="number" min={0} value={f.salary_min} onChange={(e) => setF({ ...f, salary_min: e.target.value })} placeholder="e.g. 18000" />
              </div>
              <div className="field">
                <label className="label">Maximum ({salaryUnit})</label>
                <input className="input" type="number" min={0} value={f.salary_max} onChange={(e) => setF({ ...f, salary_max: e.target.value })} placeholder="e.g. 25000" />
              </div>
            </div>
            <p className="help">Leave blank if not disclosing. Listings with a salary range get more applicants.</p>
          </div>

          {/* Experience */}
          <div className="field">
            <label className="label">Experience</label>
            <div className="flex flex-wrap gap-2">
              {EXPERIENCE_TYPES.map((t) => (
                <button key={t.v} type="button" onClick={() => setF({ ...f, experience_type: t.v })} className={f.experience_type === t.v ? "chip-active" : "chip"}>{t.l}</button>
              ))}
            </div>
            {f.experience_type !== "fresher" && (
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div className="field">
                  <label className="label">Minimum</label>
                  <div className="flex gap-2">
                    <input className="input" type="number" min={0} value={f.exp_min_years} onChange={(e) => setF({ ...f, exp_min_years: e.target.value })} placeholder="Years" />
                    <input className="input" type="number" min={0} max={11} value={f.exp_min_months} onChange={(e) => setF({ ...f, exp_min_months: e.target.value })} placeholder="Months" />
                  </div>
                </div>
                <div className="field">
                  <label className="label">Maximum <span className="text-ink-400">(optional)</span></label>
                  <div className="flex gap-2">
                    <input className="input" type="number" min={0} value={f.exp_max_years} onChange={(e) => setF({ ...f, exp_max_years: e.target.value })} placeholder="Years" />
                    <input className="input" type="number" min={0} max={11} value={f.exp_max_months} onChange={(e) => setF({ ...f, exp_max_months: e.target.value })} placeholder="Months" />
                  </div>
                </div>
              </div>
            )}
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

          {/* Job timing & working days */}
          <div className="rounded-2xl border border-ink-100 bg-ink-50/40 p-4 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-700">
              <Icon.Calendar size={16} className="text-brand" /> Timing & working days <span className="text-ink-400 font-normal">(optional)</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="field">
                <label className="label">Shift starts</label>
                <input className="input" type="time" value={f.shift_start} onChange={(e) => setF({ ...f, shift_start: e.target.value })} />
              </div>
              <div className="field">
                <label className="label">Shift ends</label>
                <input className="input" type="time" value={f.shift_end} onChange={(e) => setF({ ...f, shift_end: e.target.value })} />
              </div>
              <div className="field">
                <label className="label">Working days</label>
                <input className="input" value={f.working_days} onChange={(e) => setF({ ...f, working_days: e.target.value })} placeholder="e.g. Mon – Sat" />
              </div>
              <div className="field">
                <label className="label">Weekly off</label>
                <select className="select" value={f.weekly_off} onChange={(e) => setF({ ...f, weekly_off: e.target.value })}>
                  <option value="">— Select —</option>
                  {WEEKLY_OFF_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            </div>
          </div>

          {/* Benefits / incentives */}
          <div className="field">
            <label className="label">Incentives & benefits <span className="text-ink-400">(optional)</span></label>
            <div className="flex flex-wrap gap-2">
              {BENEFIT_PRESETS.map((b) => (
                <button key={b} type="button" onClick={() => toggleInList("benefits", b)} className={benefits.includes(b) ? "chip-active" : "chip"}>{b}</button>
              ))}
            </div>
            {benefits.filter((b) => !BENEFIT_PRESETS.includes(b)).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {benefits.filter((b) => !BENEFIT_PRESETS.includes(b)).map((b) => (
                  <span key={b} className="chip-active">{b}<button type="button" onClick={() => toggleInList("benefits", b)} className="ml-1" aria-label={`Remove ${b}`}><Icon.X size={12} /></button></span>
                ))}
              </div>
            )}
            <p className="help">Extra perks beyond salary — tap to add. Helps your job stand out.</p>
          </div>

          {/* Documents / equipment required at joining */}
          <div className="field">
            <label className="label">Required at joining <span className="text-ink-400">(optional)</span></label>
            <div className="flex flex-wrap gap-2">
              {REQUIREMENT_PRESETS.map((rq) => (
                <button key={rq} type="button" onClick={() => toggleInList("joining_requirements", rq)} className={requirements.includes(rq) ? "chip-active" : "chip"}>{rq}</button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                className="input flex-1"
                placeholder="Add custom — e.g. Own bike, Driving licence"
                value={reqInput}
                onChange={(e) => setReqInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addRequirement(); } }}
              />
              <Button type="button" onClick={addRequirement} leftIcon={<Icon.Plus size={14} />}>Add</Button>
            </div>
            {requirements.filter((rq) => !REQUIREMENT_PRESETS.includes(rq)).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {requirements.filter((rq) => !REQUIREMENT_PRESETS.includes(rq)).map((rq) => (
                  <span key={rq} className="chip-active">{rq}<button type="button" onClick={() => toggleInList("joining_requirements", rq)} className="ml-1" aria-label={`Remove ${rq}`}><Icon.X size={12} /></button></span>
                ))}
              </div>
            )}
            <p className="help">Documents or equipment the candidate should bring to join.</p>
          </div>

          {/* Security deposit */}
          <div className="rounded-2xl border border-warning-200 bg-warning-50/50 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-ink-800">Security deposit</div>
                <p className="text-xs text-ink-500">Does this job require any deposit (e.g. for a bag, gadget, or equipment)?</p>
              </div>
              <div className="flex gap-1.5 shrink-0">
                {[{ v: false, l: "No" }, { v: true, l: "Yes" }].map((o) => (
                  <button key={String(o.v)} type="button" onClick={() => setF({ ...f, has_deposit: o.v })} className={`rounded-full px-3 py-1 text-xs font-semibold ${f.has_deposit === o.v ? "bg-brand text-white" : "bg-white text-ink-600 border border-ink-200"}`}>{o.l}</button>
                ))}
              </div>
            </div>
            {f.has_deposit && (
              <div className="space-y-3">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="field">
                    <label className="label">Deposit amount (₹) <span className="text-danger-600">*</span></label>
                    <input className="input" type="number" min={0} value={f.deposit_amount} onChange={(e) => setF({ ...f, deposit_amount: e.target.value })} placeholder="e.g. 2000" />
                  </div>
                  <div className="field">
                    <label className="label">When is it collected? <span className="text-danger-600">*</span></label>
                    <select className="select" value={f.deposit_timing} onChange={(e) => setF({ ...f, deposit_timing: e.target.value })}>
                      <option value="">— Select —</option>
                      {DEPOSIT_TIMINGS.map((d) => <option key={d.v} value={d.v}>{d.l}</option>)}
                    </select>
                  </div>
                </div>
                <div className="field">
                  <label className="label">Why are you charging it?</label>
                  <textarea className="textarea" rows={2} value={f.deposit_reason} onChange={(e) => setF({ ...f, deposit_reason: e.target.value })} placeholder="e.g. Refundable deposit for company-issued delivery bag & device" />
                </div>
                <div className="rounded-xl bg-danger-50 p-3 text-xs text-danger-700">
                  ⚠️ <strong>Anti-fraud rules:</strong> Deposit terms must be genuine and refundable as stated. Demanding money under false pretexts is fraud — any such account will be <strong>permanently banned</strong> and reported as per applicable law. Candidates are advised to verify the employer before paying anything.
                </div>
              </div>
            )}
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
                  <input className="input" type="date" required={f.job_type === "walk_in"} value={f.walkin_start_date} onChange={(e) => setF({ ...f, walkin_start_date: e.target.value })} />
                </div>
                <div className="field">
                  <label className="label">End date</label>
                  <input className="input" type="date" min={f.walkin_start_date} value={f.walkin_end_date} onChange={(e) => setF({ ...f, walkin_end_date: e.target.value })} />
                  <p className="help">Leave blank if single-day</p>
                </div>
                <div className="field">
                  <label className="label">Start time</label>
                  <input className="input" type="time" value={f.walkin_start_time} onChange={(e) => setF({ ...f, walkin_start_time: e.target.value })} />
                </div>
                <div className="field">
                  <label className="label">End time</label>
                  <input className="input" type="time" value={f.walkin_end_time} onChange={(e) => setF({ ...f, walkin_end_time: e.target.value })} />
                </div>
              </div>
              <div className="field">
                <label className="label">Venue / Full address <span className="text-danger-600">*</span></label>
                <textarea className="textarea" rows={2} required={f.job_type === "walk_in"} placeholder="e.g. 3rd Floor, ABC Tower, MG Road, Bangalore — 560001" value={f.walkin_venue} onChange={(e) => setF({ ...f, walkin_venue: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field">
                  <label className="label">Contact person name</label>
                  <input className="input" placeholder="e.g. Rahul Sharma (HR)" value={f.walkin_contact_name} onChange={(e) => setF({ ...f, walkin_contact_name: e.target.value })} />
                </div>
                <div className="field">
                  <label className="label">Contact phone</label>
                  <input className="input" type="tel" placeholder="+91 98765 43210" value={f.walkin_contact_phone} onChange={(e) => setF({ ...f, walkin_contact_phone: e.target.value })} />
                </div>
              </div>
              <p className="text-xs text-violet-700">Candidates will receive a WhatsApp alert with the drive details when approved.</p>
            </div>
          )}

          {err && (
            <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">
              {err === "no_job_posts_left" ? "You're out of job posts. Buy a plan to continue."
                : err === "active_job_limit_reached" ? "You've reached the number of jobs that can be live at once on your plan. Close an active job or upgrade to post another."
                : err === "plan_expired" ? "Your plan has expired. Renew a plan to post."
                : err}
            </div>
          )}

          <div ref={reviewButton} className="flex flex-wrap gap-2">
            <Button type="submit" loading={post.isPending} rightIcon={<Icon.ArrowRight size={14} />}>
              Review job
            </Button>
            <Button type="button" variant="ghost" onClick={() => router.back()}>Cancel</Button>
          </div>
          {!canPost && !ent.isLoading && (
            <p className="text-sm text-ink-600">A plan is needed to publish. Fill the form, then choose a plan on the next step.</p>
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
                <li className="flex gap-2"><Icon.Check className="text-success-600" size={14}/> Pick a sector & category — candidates browse by sector.</li>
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
              <div className="font-semibold">
                {unlimitedPosts ? "Unlimited job posts on your plan"
                  : jobsLeft > 0 ? `${jobsLeft} job post${jobsLeft === 1 ? "" : "s"} left in your plan`
                  : "No job posts left"}
              </div>
              <p className="mt-1 text-ink-600">
                {canPost ? "Refunded automatically if your post is rejected."
                  : "Pick a plan when you publish — your filled details are kept."}
              </p>
            </div>
          </div>
        </Card>
      </aside>
      </div>

      {/* "Buy a plan for better job posting" interstitial */}
      {showPlans && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-900/50 p-4 md:p-8">
          <div className="w-full max-w-5xl rounded-3xl bg-white p-6 shadow-pop md:p-8">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-ink-900">Buy a plan for better job posting</h2>
                <p className="mt-1 text-ink-600">
                  {plansMode === "explore"
                    ? "Pick a plan now — it'll be ready to use when you post your job."
                    : "Your job details are saved. Pick a plan and we'll publish it right away."}
                </p>
              </div>
              <button type="button" aria-label="Close" className="text-ink-400 hover:text-ink-700" onClick={() => setShowPlans(false)}>
                <Icon.X size={20} />
              </button>
            </div>

            {plansQ.isLoading ? (
              <p className="text-ink-600">Loading plans…</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {((plansQ.data?.plans ?? []) as any[])
                  .filter((p) => p.payment_type === "plan_subscription" && p.tier !== "free")
                  .sort((a, b) => TIER_ORDER.indexOf(a.tier ?? "") - TIER_ORDER.indexOf(b.tier ?? ""))
                  .map((p) => (
                    <PriceCard
                      key={p.id}
                      name={p.plan_name}
                      price={Number(p.price)}
                      listPrice={p.list_price ? Number(p.list_price) : null}
                      duration={p.duration ? `${p.duration} days` : null}
                      contactSales={!!p.is_contact_sales}
                      features={p.features ?? []}
                      highlighted={p.tier === "most_popular"}
                      badge={p.tier === "most_popular" ? "Most popular" : undefined}
                      cta={p.is_contact_sales ? "Talk to sales" : Number(p.price) === 0 ? "Start free trial" : plansMode === "explore" ? "Buy plan" : "Buy & publish"}
                      onCta={() => buyPlan(p)}
                    />
                  ))}
              </div>
            )}

            {(activateFree.isPending || post.isPending) && (
              <p className="mt-4 text-sm text-ink-600">
                {plansMode === "explore" ? "Activating your plan…" : "Activating your plan and publishing your job…"}
              </p>
            )}
          </div>
        </div>
      )}
      {qrModal}
    </div>
  );
}
