import { supabaseAdmin } from "../lib/supabase";
import { computeProfileScore } from "@workisto/shared";

export async function recalcProfileScore(userId: number) {
  const admin = supabaseAdmin();
  const { data } = await admin
    .from("candidate_profiles")
    .select(`
      skills, experience_years, education, resume_id, expected_salary, preferred_location,
      dob, gender, current_location, photo_url, highest_qualification, candidate_type,
      work_experiences, experience_category_ids, preferred_category_ids, preferred_jobs
    `)
    .eq("user_id", userId)
    .single();
  if (!data) return 0;
  const score = computeProfileScore(data as any);
  await admin.from("candidate_profiles").update({ profile_score: score, updated_at: new Date().toISOString() }).eq("user_id", userId);
  return score;
}
