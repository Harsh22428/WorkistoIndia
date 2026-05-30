import { supabaseAdmin } from "../lib/supabase";
import { computeMatch } from "@workisto/shared";

export async function recommendedJobsForCandidate(candidateUserId: number, limit = 10) {
  const admin = supabaseAdmin();
  const { data: profile } = await admin
    .from("candidate_profiles")
    .select("skills, experience_years, current_location, preferred_location, expected_salary, profile_score")
    .eq("user_id", candidateUserId)
    .single();
  if (!profile) return [];

  const { data: jobs } = await admin
    .from("jobs")
    .select("id, job_title, salary_min, salary_max, experience_required, skills_required, location, job_type, employer_id, employers(company_name, company_logo)")
    .eq("status", "active")
    .limit(200);

  const scored = (jobs ?? []).map((j: any) => ({
    job: j,
    match: computeMatch(profile as any, j),
  }));
  scored.sort((a, b) => b.match.total - a.match.total);
  return scored.slice(0, limit);
}

export async function recommendedCandidatesForJob(jobId: number, limit = 10) {
  const admin = supabaseAdmin();
  const { data: job } = await admin
    .from("jobs")
    .select("id, skills_required, experience_required, location, salary_min, salary_max")
    .eq("id", jobId)
    .single();
  if (!job) return [];

  const { data: candidates } = await admin
    .from("candidate_profiles")
    .select("user_id, skills, experience_years, current_location, preferred_location, expected_salary, profile_score, boost_status, users(name, email)")
    .order("boost_status", { ascending: false })
    .order("profile_score", { ascending: false })
    .limit(500);

  const scored = (candidates ?? []).map((c: any) => ({
    candidate: c,
    match: computeMatch(c, job as any),
  }));
  // Tie-break: boosted first on equal score
  scored.sort((a, b) => {
    if (b.match.total !== a.match.total) return b.match.total - a.match.total;
    return Number(!!b.candidate.boost_status) - Number(!!a.candidate.boost_status);
  });
  return scored.slice(0, limit);
}
