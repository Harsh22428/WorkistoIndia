import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import type { useSession } from "./session";

type Request = ReturnType<typeof useSession>["candidateRequest"];

const profile = z.object({
  users: z.object({ name: z.string().nullish(), email: z.string().nullish() }).nullish(),
  current_location: z.string().nullish(),
  highest_qualification: z.string().nullish(),
  education: z.string().nullish(),
  experience_years: z.number().nullish(),
  professional_summary: z.string().nullish(),
  skills: z.array(z.string()).nullish(),
  preferred_jobs: z.array(z.string()).nullish(),
  profile_score: z.number().nullish(),
  onboarding_step: z.number().int().nullish(),
  photo_url: z.string().nullish(),
  dob: z.string().nullish(),
  gender: z.enum(["male", "female", "other"]).nullish(),
  branch_specialization: z.string().nullish(),
  college_name: z.string().nullish(),
  additional_education: z.array(z.object({ course_name: z.string(), institute_name: z.string(), completion_year: z.number().optional() })).nullish(),
  candidate_type: z.enum(["fresher", "experienced"]).nullish(),
  work_experiences: z.array(z.object({
    company_name: z.string(), job_title: z.string(), start_date: z.string(), end_date: z.string().optional(), is_current: z.boolean().optional(),
    employment_type: z.string().optional(), location: z.string().optional(), description: z.string().optional(),
    exp_years: z.number().optional(), exp_months: z.number().optional(),
  })).nullish(),
  expected_salary: z.number().nullish(),
  preferred_locations: z.array(z.object({ state: z.string(), city: z.string() })).nullish(),
});

export type ProfileData = z.infer<typeof profile>;

const resumeInfo = z.object({ id: z.number().int(), resume_file: z.string().nullish(), resume_score: z.number().nullish() });
export const resume = z.object({ resume: resumeInfo.nullable() });
export const resumeUploaded = z.object({ resume: resumeInfo });

export function profileQuery(accountId: number, request: Request) {
  return queryOptions({
    queryKey: ["candidate", accountId, "profile"] as const,
    queryFn: ({ signal }) => request(accountId, "/api/candidate/profile", z.object({ profile }), { signal }),
  });
}

export function resumeQuery(accountId: number, request: Request) {
  return queryOptions({
    queryKey: ["candidate", accountId, "resume"] as const,
    queryFn: ({ signal }) => request(accountId, "/api/candidate/resume", resume, { signal }),
  });
}
