// Screen 18 — Post Job (with Sector → Category → Role picker)
"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, apiErrorMessage } from "@/lib/api";
import { payWithRazorpay } from "@/lib/razorpay";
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

export default function PostJob() {
  const router = useRouter();
  const qc = useQueryClient();
  const ent = useQuery({ queryKey: ["emp-entitlements"], queryFn: () => api("/api/employer/entitlements") });
  const unlimitedPosts = !!ent.data?.unlimited_posts;
  const jobsLeft = unlimitedPosts ? Infinity : (ent.data?.job_posts_remaining ?? 0);
  const planExpired = !!ent.data?.plan_expired;
  // Can publish right now if the plan is live and there's posting capacity.
  const canPost = !planExpired && (unlimitedPosts || jobsLeft > 0);

  // "Buy a plan for better job posting" interstitial — shown when the employer
  // tries to publish without posting capacity. Form state stays intact behind it.
  const [showPlans, setShowPlans] = useState(false);
  const plansQ = useQuery({
    queryKey: ["emp-plans"], queryFn: () => api("/api/plans?plan_type=employer"), enabled: showPlans,
  });

  const [f, setF] = useState<any>({
    job_title: "", job_description: "", salary_min: 0, salary_max: 0,
    experience_required: 0, skills_required: [] as string[], location: "", job_type: "full_time",
    sector_id: null, category_id: null,
    walkin_start_date: "", walkin_end_date: "", walkin_start_time: "",
    walkin_end_time: "", walkin_venue: "", walkin_contact_name: "", walkin_contact_phone: "",
  });
  const [err, setErr] = useState("");
  const [skillInput, setSkillInput] = useState("");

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

  function applyRoleSuggestion(title: string) {
    setF({ ...f, job_title: title });
    setShowRoleSuggestions(false);
  }

  const post = useMutation({
    mutationFn: () => api("/api/employer/post-job", {
      method: "POST",
      body: JSON.stringify({
        ...f,
        salary_min: Number(f.salary_min),
        salary_max: Number(f.salary_max),
        experience_required: Number(f.experience_required),
        skills_required: Array.isArray(f.skills_required)
          ? f.skills_required
          : String(f.skills_required).split(",").map((s: string) => s.trim()).filter(Boolean),
      }),
    }),
    onSuccess: () => router.push("/employer/jobs?posted=1"),
    onError: (e: any) => setErr(apiErrorMessage(e)),
  });

  // After a plan is acquired from the interstitial, refresh entitlements, close
  // the interstitial, and publish the (still-filled) job automatically.
  async function afterPlanAcquired() {
    await qc.invalidateQueries({ queryKey: ["emp-entitlements"] });
    setShowPlans(false);
    setErr("");
    post.mutate();
  }

  const activateFree = useMutation({
    mutationFn: (plan_id: number) => api("/api/employer/activate-free-plan", { method: "POST", body: JSON.stringify({ plan_id }) }),
    onSuccess: afterPlanAcquired,
    onError: (e: any) => setErr(apiErrorMessage(e)),
  });

  function buyPlan(p: any) {
    if (p.is_contact_sales) { location.href = "/contact?side=employer"; return; }
    if (Number(p.price) === 0) { activateFree.mutate(p.id); return; }
    payWithRazorpay(
      { plan_id: p.id, payment_type: "plan_subscription" },
      { onSuccess: () => { afterPlanAcquired(); }, onError: (m) => setErr(m) },
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardHeader
          title="Post a job"
          description={canPost
            ? "Uses 1 job post from your plan. Goes live after admin approval — usually within an hour."
            : "Fill in the details — you'll pick a plan before it publishes. Goes live after admin approval."}
        />
        <form className="space-y-5" onSubmit={(e) => {
          e.preventDefault();
          if (!Array.isArray(f.skills_required) || f.skills_required.length === 0) {
            setErr("Add at least one required skill.");
            return;
          }
          setErr("");
          // No posting capacity (no plan / out of posts / expired) → surface the
          // "Buy a plan" step. The filled form stays intact behind it.
          if (!canPost) { setShowPlans(true); return; }
          post.mutate();
        }}>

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
            {showRoleSuggestions && roleSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-xl border border-ink-200 bg-white shadow-pop">
                {roleSuggestions
                  .filter((r) => !f.job_title || r.title_en.toLowerCase().includes(f.job_title.toLowerCase()))
                  .map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-brand-50 hover:text-brand-700"
                      onMouseDown={() => applyRoleSuggestion(r.title_en)}
                    >
                      <Icon.Briefcase size={14} className="shrink-0 text-ink-400" />
                      {r.title_en}
                    </button>
                  ))}
              </div>
            )}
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
                <button key={t.v} type="button" onClick={() => setF({ ...f, job_type: t.v })} className={f.job_type === t.v ? "chip-active" : "chip"}>{t.l}</button>
              ))}
            </div>
          </div>

          {/* Walk-in specific fields */}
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

          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={post.isPending} rightIcon={<Icon.ArrowRight size={14} />}>
              {canPost ? "Publish job" : "Continue to plans"}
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

      {/* "Buy a plan for better job posting" interstitial */}
      {showPlans && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink-900/50 p-4 md:p-8">
          <div className="w-full max-w-5xl rounded-3xl bg-white p-6 shadow-pop md:p-8">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-ink-900">Buy a plan for better job posting</h2>
                <p className="mt-1 text-ink-600">Your job details are saved. Pick a plan and we&apos;ll publish it right away.</p>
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
                      cta={p.is_contact_sales ? "Talk to sales" : Number(p.price) === 0 ? "Start free trial" : "Buy & publish"}
                      onCta={() => buyPlan(p)}
                    />
                  ))}
              </div>
            )}

            {(activateFree.isPending || post.isPending) && (
              <p className="mt-4 text-sm text-ink-600">Activating your plan and publishing your job…</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
