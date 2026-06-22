// Screen 7 — Profile Edit
"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { BasicProfileForm } from "@/components/BasicProfileForm";

export default function ProfileEdit() {
  const router = useRouter();
  const { data, refetch } = useQuery({ queryKey: ["candidate-profile"], queryFn: () => api("/api/candidate/profile") });
  const [form, setForm] = useState<any>({ skills: [], experience_years: 0, education: "", current_location: "", preferred_location: "", expected_salary: 0 });
  const [skillInput, setSkillInput] = useState("");
  useEffect(() => { if (data?.profile) setForm((f: any) => ({ ...f, ...data.profile, skills: data.profile.skills ?? [] })); }, [data]);

  const save = useMutation({
    mutationFn: () => api("/api/candidate/profile", { method: "PUT", body: JSON.stringify({
      ...form,
      experience_years: Number(form.experience_years),
      expected_salary: Number(form.expected_salary),
      skills: Array.isArray(form.skills) ? form.skills : String(form.skills).split(",").map((s: string) => s.trim()).filter(Boolean),
    })}),
    onSuccess: async () => {
      await refetch();
      // Profile saved — take the candidate straight to their job matches.
      router.push("/candidate/recommended");
    },
  });

  const score = data?.profile?.profile_score ?? 0;

  function addSkill() {
    const v = skillInput.trim();
    if (!v) return;
    const next = Array.isArray(form.skills) ? [...form.skills, v] : [v];
    setForm({ ...form, skills: Array.from(new Set(next)) });
    setSkillInput("");
  }
  function removeSkill(s: string) {
    setForm({ ...form, skills: (form.skills as string[]).filter((x) => x !== s) });
  }

  return (
    <div className="space-y-6">
      <BasicProfileForm />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Card>
          <CardHeader title="About you" description="The more accurate, the better your matches." />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field">
              <label className="label">Experience (years)</label>
              <input className="input" type="number" min={0} value={form.experience_years ?? 0} onChange={(e) => setForm({ ...form, experience_years: e.target.value })} />
            </div>
            <div className="field">
              <label className="label">Expected salary (₹/yr)</label>
              <input className="input" type="number" min={0} value={form.expected_salary ?? 0} onChange={(e) => setForm({ ...form, expected_salary: e.target.value })} />
            </div>
            <div className="field sm:col-span-2">
              <label className="label">Education</label>
              <input className="input" placeholder="e.g. B.Tech CSE, Pune University" value={form.education ?? ""} onChange={(e) => setForm({ ...form, education: e.target.value })} />
            </div>
            <div className="field">
              <label className="label">Current location</label>
              <div className="relative">
                <Icon.MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input className="input pl-10" value={form.current_location ?? ""} onChange={(e) => setForm({ ...form, current_location: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <label className="label">Preferred location</label>
              <div className="relative">
                <Icon.MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" size={16} />
                <input className="input pl-10" value={form.preferred_location ?? ""} onChange={(e) => setForm({ ...form, preferred_location: e.target.value })} />
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Skills" description="Add 3–8 skills. Press Enter to add." />
          <div className="flex gap-2">
            <input
              className="input flex-1"
              placeholder="e.g. Sales, Negotiation"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }}
            />
            <Button type="button" onClick={addSkill} leftIcon={<Icon.Plus size={14} />}>Add</Button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(Array.isArray(form.skills) ? form.skills : []).map((s: string) => (
              <span key={s} className="chip">
                {s}
                <button type="button" onClick={() => removeSkill(s)} className="ml-1 text-ink-400 hover:text-danger-600" aria-label={`Remove ${s}`}><Icon.X size={12} /></button>
              </span>
            ))}
            {(!form.skills || form.skills.length === 0) && <p className="text-sm text-ink-500">No skills yet — add a few above.</p>}
          </div>
        </Card>

        <div className="sticky bottom-4 z-10 flex flex-col-reverse gap-2 rounded-2xl border border-ink-100 bg-white p-3 shadow-card sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm text-ink-500">{save.isSuccess ? <span className="font-semibold text-success-700">Saved.</span> : "Changes are saved when you click 'Save profile'."}</div>
          <Button type="submit" loading={save.isPending} rightIcon={<Icon.Check size={14} />}>Save profile</Button>
        </div>
      </form>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-500">Wallet balance</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-3xl font-bold">{data?.profile?.credits ?? 0}</span>
                <span className="text-sm text-ink-500">credits</span>
              </div>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-warning-50 text-warning-600"><Icon.Coins /></span>
          </div>
          <p className="mt-2 text-xs text-ink-500">
            {(data?.profile?.credits ?? 0) > 0
              ? "Use credits for boosts, premium services, and more."
              : "You're out of credits. Upgrade to keep using premium features."}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-500">Profile strength</div>
              <div className="mt-1 font-display text-3xl font-bold">{score}%</div>
            </div>
            <Badge tone={score >= 80 ? "success" : score >= 50 ? "brand" : "warning"}>{score >= 80 ? "Great" : score >= 50 ? "Good" : "Needs work"}</Badge>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink-100">
            <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${score}%` }} />
          </div>
          <ul className="mt-4 space-y-2 text-sm text-ink-700">
            <li className="flex items-center gap-2">
              {((form.skills?.length ?? 0) >= 3) ? <Icon.Check className="text-success-600" /> : <Icon.X className="text-ink-300" />} Add 3+ skills
            </li>
            <li className="flex items-center gap-2">
              {form.experience_years > 0 ? <Icon.Check className="text-success-600" /> : <Icon.X className="text-ink-300" />} Set experience
            </li>
            <li className="flex items-center gap-2">
              {form.expected_salary > 0 ? <Icon.Check className="text-success-600" /> : <Icon.X className="text-ink-300" />} Set expected salary
            </li>
            <li className="flex items-center gap-2">
              {form.education ? <Icon.Check className="text-success-600" /> : <Icon.X className="text-ink-300" />} Add education
            </li>
            <li className="flex items-center gap-2">
              {(form.current_location && form.preferred_location) ? <Icon.Check className="text-success-600" /> : <Icon.X className="text-ink-300" />} Set both locations
            </li>
          </ul>
        </Card>
      </aside>
      </div>
    </div>
  );
}
