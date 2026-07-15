// Profile strength score — Section 6.6 (max 100)
//
// Rebalanced for the profile completion wizard (migration 0026): each of the
// four wizard steps (+ Job Type, folded in as step 3.5) now contributes,
// alongside the pre-existing resume/salary bonuses.
//   Personal (dob+gender+location) 15 · Education 15 · Experience 15
//   · Job type 10 · Skills 15 · Resume 10 · Expected salary 10 · Photo 10
export interface ProfileScoreInput {
  skills?: string[] | null;
  experience_years?: number | null;
  education?: string | null;
  resume_id?: number | null;
  expected_salary?: number | null;
  preferred_location?: string | null;
  dob?: string | null;
  gender?: string | null;
  current_location?: string | null;
  photo_url?: string | null;
  highest_qualification?: string | null;
  candidate_type?: string | null;
  work_experiences?: unknown[] | null;
  experience_category_ids?: number[] | null;
  preferred_category_ids?: number[] | null;
  preferred_jobs?: string[] | null;
}

export function computeProfileScore(p: ProfileScoreInput): number {
  let score = 0;
  if (p.dob && p.gender && p.current_location && p.current_location.trim().length > 0) score += 15;
  if (p.highest_qualification && p.highest_qualification.trim().length > 0) score += 15;
  if (p.candidate_type === "fresher" || (p.candidate_type === "experienced" && (p.work_experiences ?? []).length > 0)) score += 15;
  if ((p.preferred_jobs ?? []).length > 0 || (p.experience_category_ids ?? []).length > 0 || (p.preferred_category_ids ?? []).length > 0) score += 10;
  if ((p.skills ?? []).length >= 3) score += 15;
  if (p.resume_id) score += 10;
  if ((p.expected_salary ?? 0) > 0) score += 10;
  if (p.photo_url) score += 10;
  return Math.min(100, score);
}

// Resume analyzer scoring — Section 6.3 (max 100)
// 30 keywords + 20 skills + 20 experience + 15 formatting + 15 summary
export interface ResumeAnalysis {
  score: number;
  factors: {
    keyword_match: number; // 0–30
    skills_section: number; // 0–20
    experience_clarity: number; // 0–20
    formatting: number; // 0–15
    summary_section: number; // 0–15
  };
  missing_keywords: string[];
  suggestions: string[];
}

const STANDARD_KEYWORDS = [
  "communication", "leadership", "teamwork", "problem solving", "management",
  "analysis", "project", "development", "design", "strategy", "sales",
  "marketing", "customer", "operations", "engineering", "data", "research",
];

export function analyzeResumeText(text: string, targetKeywords: string[] = STANDARD_KEYWORDS): ResumeAnalysis {
  const lower = text.toLowerCase();
  const tokens = lower.split(/\s+/);
  const wordCount = tokens.length;

  const matched = targetKeywords.filter((k) => lower.includes(k.toLowerCase()));
  const keyword_match = Math.round((matched.length / Math.max(1, targetKeywords.length)) * 30);
  const missing_keywords = targetKeywords.filter((k) => !lower.includes(k.toLowerCase()));

  const hasSkills = /\b(skills?|technical skills?|key skills?)\b/i.test(text);
  const skillBullets = (text.match(/[•●\-*]/g) ?? []).length;
  const skills_section = hasSkills ? Math.min(20, 10 + Math.min(10, Math.floor(skillBullets / 2))) : 0;

  const hasDates = /(19|20)\d{2}/.test(text);
  const hasExperience = /\b(experience|work history|employment)\b/i.test(text);
  const experience_clarity = (hasExperience ? 10 : 0) + (hasDates ? 10 : 0);

  const hasHeadings = /\n[A-Z][A-Z\s]{3,}\n/.test(text) || /\b(Experience|Education|Skills|Summary)\b/.test(text);
  const lengthOk = wordCount > 150 && wordCount < 1500;
  const formatting = (hasHeadings ? 8 : 0) + (lengthOk ? 7 : 0);

  const hasSummary = /\b(summary|objective|profile)\b/i.test(text);
  const summary_section = hasSummary ? 15 : 0;

  const score = keyword_match + skills_section + experience_clarity + formatting + summary_section;

  const suggestions: string[] = [];
  if (keyword_match < 20) suggestions.push("Add more industry-relevant keywords matching your target role.");
  if (skills_section < 15) suggestions.push("Create a dedicated 'Skills' section with 6–10 bullet points.");
  if (experience_clarity < 15) suggestions.push("List each role with company, title, and start/end dates.");
  if (formatting < 10) suggestions.push("Use clear section headings (Summary, Experience, Education, Skills).");
  if (summary_section === 0) suggestions.push("Add a 2–3 line professional summary at the top.");
  if (missing_keywords.length > 0) {
    suggestions.push(`Consider adding keywords: ${missing_keywords.slice(0, 6).join(", ")}.`);
  }

  return {
    score: Math.min(100, score),
    factors: { keyword_match, skills_section, experience_clarity, formatting, summary_section },
    missing_keywords: missing_keywords.slice(0, 12),
    suggestions,
  };
}
