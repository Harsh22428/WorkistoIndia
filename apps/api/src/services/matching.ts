import { supabaseAdmin } from "../lib/supabase";
import { computeMatch } from "@workisto/shared";
import { publishedWalkInFilter } from "./jobPublication";

export async function recommendedJobsForCandidate(
  candidateUserId: number,
  limit = 10,
  opts: { verifiedOnly?: boolean } = {},
) {
  const admin = supabaseAdmin();
  const { data: profile } = await admin
    .from("candidate_profiles")
    .select("skills, experience_years, current_location, preferred_location, preferred_locations, expected_salary, profile_score")
    .eq("user_id", candidateUserId)
    .single();
  if (!profile) return [];

  // verifiedOnly (paid Verified Job Search Filter) → inner-join employers and
  // keep only verified ones; otherwise a plain left-join for company display.
  const employerJoin = opts.verifiedOnly
    ? "employers!inner(company_name, company_logo, verification_status)"
    : "employers(company_name, company_logo)";
  let jobsQuery = admin
    .from("jobs")
    .select(`id, job_title, salary_min, salary_max, experience_required, skills_required, location, city, state, job_type, employer_id, ${employerJoin}`)
    .eq("status", "active")
    .eq("hidden_by_plan", false)  // don't recommend jobs whose employer plan lapsed (they 404 in public detail)
    .or(publishedWalkInFilter())
    .limit(200);
  if (opts.verifiedOnly) jobsQuery = jobsQuery.eq("employers.verification_status", "verified");
  const { data: jobs } = await jobsQuery;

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
    .select("id, skills_required, experience_required, location, city, state, salary_min, salary_max")
    .eq("id", jobId)
    .single();
  if (!job) return [];

  const { data: candidates } = await admin
    .from("candidate_profiles")
    .select("user_id, skills, experience_years, current_location, preferred_location, preferred_locations, expected_salary, profile_score, boost_status, users(id, name)")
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
