// Screen 7 — Profile Completion Wizard
"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { api, apiErrorMessage } from "@/lib/api";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { PersonalDetailsStep } from "@/components/profile-wizard/PersonalDetailsStep";
import { EducationStep } from "@/components/profile-wizard/EducationStep";
import { ExperienceStep } from "@/components/profile-wizard/ExperienceStep";
import { JobTypeStep } from "@/components/profile-wizard/JobTypeStep";
import { SkillsStep } from "@/components/profile-wizard/SkillsStep";

const STEPS = [
  { n: 1, label: "Personal" },
  { n: 2, label: "Education" },
  { n: 3, label: "Experience" },
  { n: 4, label: "Job type" },
  { n: 5, label: "Skills" },
] as const;

const EMPTY_FORM = {
  name: "", email: "", mobile: "", dob: "", gender: "", current_location: "", photo_url: null as string | null,
  highest_qualification: "", branch_specialization: "", college_name: "",
  additional_education: [] as any[],
  candidate_type: "" as "" | "fresher" | "experienced",
  professional_summary: "",
  work_experiences: [] as any[],
  preferred_jobs: [] as string[],
  skills: [] as string[],
  expected_salary: 0,
  preferred_location: "",
  preferred_locations: [] as { state: string; city: string }[],
  experience_years: 0,
  education: "",
};

function StepBar({ current, furthestDone, onJump }: { current: number; furthestDone: number; onJump: (step: number) => void }) {
  return (
    <div className="flex items-center gap-0 overflow-x-auto pb-1">
      {STEPS.map((s, i) => {
        const done = s.n <= furthestDone;
        const isCurrent = s.n === current;
        // A section unlocks only once every section before it is completed.
        const locked = s.n > furthestDone + 1;
        return (
          <div key={s.n} className="flex items-center">
            <button
              type="button"
              onClick={() => onJump(s.n)}
              disabled={locked}
              className={`flex flex-col items-center gap-1 ${locked ? "cursor-not-allowed opacity-60" : ""}`}
              aria-label={locked ? `Step ${s.n} (${s.label}) is locked — complete the previous sections first` : `Go to step ${s.n}: ${s.label}`}
              title={locked ? "Complete the previous sections to unlock" : undefined}
            >
              <div className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold transition-colors ${
                isCurrent ? "bg-brand text-white ring-4 ring-brand-100" :
                done ? "bg-success-600 text-white" :
                "bg-ink-100 text-ink-400"
              }`}>
                {done && !isCurrent ? <Icon.Check size={14} /> : locked ? <Icon.Lock size={12} /> : s.n}
              </div>
              <span className={`whitespace-nowrap text-[10px] font-medium ${isCurrent ? "text-brand-700" : done ? "text-success-700" : "text-ink-400"}`}>{s.label}</span>
            </button>
            {i < STEPS.length - 1 && (
              <div className={`mb-4 mx-2 h-px w-8 shrink-0 transition-colors sm:w-12 ${done ? "bg-success-400" : "bg-ink-200"}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function ProfileWizard() {
  const router = useRouter();
  const params = useSearchParams();
  const { data, refetch } = useQuery({ queryKey: ["candidate-profile"], queryFn: () => api("/api/candidate/profile") });

  const [form, setForm] = useState<typeof EMPTY_FORM>(EMPTY_FORM);
  const [step, setStep] = useState(1);
  const [furthestDone, setFurthestDone] = useState(0);
  const [err, setErr] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!data?.profile || hydrated) return;
    const p = data.profile;
    setForm((f) => ({
      ...f,
      name: p.users?.name ?? "",
      email: p.users?.email ?? "",
      mobile: p.users?.mobile ?? "",
      dob: p.dob ?? "",
      gender: p.gender ?? "",
      current_location: p.current_location ?? "",
      photo_url: p.photo_url ?? null,
      highest_qualification: p.highest_qualification ?? "",
      branch_specialization: p.branch_specialization ?? "",
      college_name: p.college_name ?? "",
      additional_education: p.additional_education ?? [],
      candidate_type: p.candidate_type ?? "",
      professional_summary: p.professional_summary ?? "",
      work_experiences: p.work_experiences ?? [],
      preferred_jobs: p.preferred_jobs ?? [],
      skills: p.skills ?? [],
      expected_salary: p.expected_salary ?? 0,
      preferred_location: p.preferred_location ?? "",
      // Defensive: JSONB is schemaless — drop hand-edited/blank entries.
      preferred_locations: (p.preferred_locations ?? []).filter((l: any) => l?.state || l?.city),
      experience_years: p.experience_years ?? 0,
      education: p.education ?? "",
    }));
    // Clamp: legacy profiles saved onboarding_step up to 6 (old Locations step).
    const done = Math.min(p.onboarding_step ?? 0, STEPS.length);
    setFurthestDone(done);
    const requestedStep = Number(params.get("step"));
    // Deep links can't skip ahead of the first incomplete section either.
    const startStep = requestedStep >= 1 && requestedStep <= Math.min(done + 1, STEPS.length)
      ? requestedStep
      : Math.min(done + 1, STEPS.length);
    setStep(startStep);
    setHydrated(true);
  }, [data, hydrated, params]);

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => api("/api/candidate/profile", { method: "PUT", body: JSON.stringify(body) }),
    onSuccess: () => refetch(),
  });

  const [savedMsg, setSavedMsg] = useState(false);

  function patch<K extends keyof typeof EMPTY_FORM>(p: Partial<Pick<typeof EMPTY_FORM, K>>) {
    setForm((f) => ({ ...f, ...p }));
  }

  function stepPayload(): Record<string, unknown> {
    switch (step) {
      case 1: return { name: form.name, dob: form.dob, gender: form.gender, current_location: form.current_location };
      case 2: return {
        highest_qualification: form.highest_qualification,
        branch_specialization: form.branch_specialization,
        college_name: form.college_name,
        additional_education: (form.additional_education as any[])
          .filter((e) => e.course_name || e.institute_name)
          .map((e) => ({ ...e, completion_year: e.completion_year || undefined })),
      };
      case 3: return {
        candidate_type: form.candidate_type,
        professional_summary: form.professional_summary,
        work_experiences: form.candidate_type === "experienced"
          ? (form.work_experiences as any[]).map((e) => ({
              ...e,
              exp_years: e.exp_years || undefined,
              exp_months: e.exp_months || undefined,
              end_date: e.is_current ? undefined : e.end_date,
            }))
          : [],
      };
      case 4: {
        // Keep only complete location rows and dedupe case-insensitively (state+city).
        const seen = new Set<string>();
        const preferred_locations = form.preferred_locations
          .filter((l) => l.state && l.city.trim())
          .map((l) => ({ state: l.state, city: l.city.trim() }))
          .filter((l) => {
            const key = `${l.state}|${l.city.toLowerCase()}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          })
          .slice(0, 3);
        return { preferred_jobs: form.preferred_jobs.slice(0, 10), preferred_locations };
      }
      case 5: return { skills: form.skills };
      default: return {};
    }
  }

  function validateStep(): string | null {
    if (step === 1) {
      if (!form.name.trim()) return "Full name is required.";
      if (!form.dob) return "Date of birth is required.";
      if (!form.gender) return "Gender is required.";
      if (!form.current_location.trim()) return "Current location is required.";
    }
    if (step === 2 && !form.highest_qualification.trim()) return "Highest qualification is required.";
    if (step === 3) {
      if (!form.candidate_type) return "Please select fresher or experienced.";
      if (form.candidate_type === "experienced" && form.work_experiences.length === 0) return "Add at least one work experience.";
    }
    if (step === 4) {
      if (form.preferred_jobs.length === 0) return "Add at least one preferred job.";
      // Locations are optional ("flexible") — but a row with a state picked
      // and no city would silently drop on save; flag it.
      for (let i = 0; i < form.preferred_locations.length; i++) {
        const l = form.preferred_locations[i];
        if (l.state && !l.city.trim()) return `Pick a city for location ${i + 1}, or remove it.`;
      }
    }
    return null;
  }

  async function saveAndContinue() {
    const validationError = validateStep();
    if (validationError) { setErr(validationError); return; }
    setErr("");
    setSavedMsg(false);
    // Editing an already-completed section (profile 100% done) → save in
    // place; completing a NEW section → advance to the next one.
    const editingDoneSection = step <= furthestDone;
    try {
      await save.mutateAsync({ ...stepPayload(), onboarding_step: Math.max(furthestDone, step) });
      setFurthestDone((d) => Math.max(d, step));
      if (editingDoneSection) {
        setSavedMsg(true);
      } else if (step < STEPS.length) {
        setStep(step + 1);
      } else {
        router.push("/candidate/recommended");
      }
    } catch (e: any) {
      setErr(apiErrorMessage(e));
    }
  }

  async function saveAndExit() {
    const validationError = validateStep();
    if (validationError) { setErr(validationError); return; }
    setErr("");
    try {
      await save.mutateAsync({ ...stepPayload(), onboarding_step: Math.max(furthestDone, step) });
      router.push("/candidate");
    } catch (e: any) {
      setErr(apiErrorMessage(e));
    }
  }

  // Jump to a completed step (or the first incomplete one) — lets a candidate
  // edit a finished section without re-walking the wizard. Sections after the
  // first incomplete one stay locked until the ones before them are done.
  function jumpTo(target: number) {
    if (target > furthestDone + 1) return;
    setErr("");
    setSavedMsg(false);
    setStep(target);
  }

  const score = data?.profile?.profile_score ?? 0;
  const pct = Math.round((furthestDone / STEPS.length) * 100);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Complete your profile"
          description={`${furthestDone} of ${STEPS.length} sections done · Profile strength ${score}%`}
          action={<Badge tone={pct === 100 ? "success" : pct >= 50 ? "brand" : "warning"}>{pct}% complete</Badge>}
        />
        <StepBar current={step} furthestDone={furthestDone} onJump={jumpTo} />
      </Card>

      <Card>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.2 }}
          >
            {step === 1 && (
              <PersonalDetailsStep
                form={form}
                onChange={patch}
                onPhotoUploaded={(photo_url) => patch({ photo_url })}
              />
            )}
            {step === 2 && <EducationStep form={form} onChange={patch} />}
            {step === 3 && <ExperienceStep form={form} onChange={patch} />}
            {step === 4 && <JobTypeStep form={form} onChange={patch} />}
            {step === 5 && <SkillsStep skills={form.skills} onChange={(skills) => patch({ skills })} />}
          </motion.div>
        </AnimatePresence>

        {err && <div className="mt-4 rounded-xl bg-danger-50 p-3 text-sm text-danger-700">{err}</div>}
        {savedMsg && <div className="mt-4 rounded-xl bg-success-50 p-3 text-sm font-semibold text-success-700">Saved. You can keep editing or jump to another section.</div>}

        <div className="mt-6 flex flex-col-reverse gap-2 border-t border-ink-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            {step > 1 && <Button type="button" variant="outline" onClick={() => jumpTo(step - 1)}>Back</Button>}
            <Button type="button" variant="ghost" onClick={saveAndExit} loading={save.isPending}>Save &amp; exit</Button>
          </div>
          <Button type="button" onClick={saveAndContinue} loading={save.isPending} rightIcon={<Icon.ArrowRight size={14} />}>
            {step < STEPS.length ? "Save & continue" : "Save & finish"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
