// Matching engine — rule-based scoring per Section 6.1
// Total: 100 points (40 skills + 25 experience + 20 location + 10 salary + 5 profile)

export interface CandidateForMatch {
  skills: string[];
  experience_years: number;
  current_location?: string | null;
  preferred_location?: string | null;
  preferred_locations?: { state?: string | null; city?: string | null }[] | null;
  expected_salary?: number | null;
  profile_score?: number | null;
}

export interface JobForMatch {
  skills_required: string[];
  experience_required: number;
  location: string;
  city?: string | null;
  state?: string | null;
  salary_min: number;
  salary_max: number;
}

export interface MatchBreakdown {
  skill: number;
  experience: number;
  location: number;
  salary: number;
  profile: number;
  total: number; // 0–100
}

const norm = (s: string) => s.trim().toLowerCase();

export function computeMatch(
  candidate: CandidateForMatch,
  job: JobForMatch,
): MatchBreakdown {
  const reqSkills = (job.skills_required ?? []).map(norm);
  const candSkills = (candidate.skills ?? []).map(norm);

  const matchedSkills = reqSkills.filter((s) => candSkills.includes(s));
  const skill = reqSkills.length
    ? (matchedSkills.length / reqSkills.length) * 40
    : 0;

  const experience =
    candidate.experience_years >= job.experience_required ? 25 : 0;

  // Location: 20 pts on a preferred-city hit, 10 on a state-only hit.
  // Candidates without preferred_locations (all pre-0027 rows) keep the
  // legacy exact-string rule untouched.
  const prefs = (candidate.preferred_locations ?? [])
    .filter((p) => p?.city && p?.state)
    .map((p) => ({ state: norm(p.state!), city: norm(p.city!) }));

  let location = 0;
  if (prefs.length) {
    const jobCity = norm(job.city ?? "");
    const jobState = norm(job.state ?? "");
    // Legacy/edited jobs may lack structured city/state — fall back to
    // comma-segment equality on the composed "Area, City, State" string.
    // (Never raw substring: "Agra" must not match "Agra Road, Jaipur".)
    const segments = norm(job.location ?? "").split(",").map((s) => s.trim());
    const cityHit = prefs.some((p) => (jobCity ? jobCity === p.city : segments.includes(p.city)));
    const stateHit = prefs.some((p) => (jobState ? jobState === p.state : segments.includes(p.state)));
    location = cityHit ? 20 : stateHit ? 10 : 0;
  } else {
    const candLoc = norm(candidate.preferred_location ?? candidate.current_location ?? "");
    const jobLoc = norm(job.location ?? "");
    location = candLoc && jobLoc && candLoc === jobLoc ? 20 : 0;
  }

  const expected = candidate.expected_salary ?? 0;
  const salary =
    expected > 0 && expected >= job.salary_min && expected <= job.salary_max
      ? 10
      : 0;

  const profile = Math.min(100, Math.max(0, candidate.profile_score ?? 0)) / 100 * 5;

  const total = Math.round(skill + experience + location + salary + profile);
  return {
    skill: Math.round(skill),
    experience,
    location,
    salary,
    profile: Math.round(profile),
    total,
  };
}
