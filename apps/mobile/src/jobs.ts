import { JOINING_URGENCIES, type JoiningUrgency, ContractTermsSchema, JOB_TYPES, RemoteJobSchema, ScreeningQuestionSchema } from "@workisto/shared";
import { z } from "zod";
import { getApi } from "./api";

export type JobType = (typeof JOB_TYPES)[number];
export type JobFilters = {
  role: string; city: string; type?: JobType; salary?: string; salaryMax?: string; experience?: string;
  urgency?: JoiningUrgency; sort?: "salary_desc"; sector?: string; category?: string; near?: { lat: number; lng: number };
};

const employer = z.object({
  company_name: z.string().nullish(),
  verification_status: z.string().nullish(),
});

export const jobSummary = z.object({
  id: z.number().int().positive().safe(),
  job_title: z.string(),
  created_at: z.string().nullish(),
  location: z.string().nullish(),
  joining_urgency: z.enum(JOINING_URGENCIES).nullish(),
  contract_terms: ContractTermsSchema.nullish(),
  job_type: z.string().nullish(),
  salary_min: z.number().nullish(),
  salary_max: z.number().nullish(),
  salary_period: z.string().nullish(),
  distance_km: z.number().nonnegative().optional(),
  employers: employer.nullish(),
});

const jobDetails = jobSummary.extend({
  screening_questions: z.array(ScreeningQuestionSchema).optional(),
  screening_version: z.number().int().nonnegative().optional(),
  remote_details: RemoteJobSchema.nullish(),
  job_description: z.string().nullish(),
  experience_type: z.string().nullish(),
  experience_required: z.number().nullish(),
  shift_start: z.string().nullish(),
  shift_end: z.string().nullish(),
  skills_required: z.array(z.string()).nullish(),
  walkin_start_date: z.string().nullish(),
  walkin_end_date: z.string().nullish(),
  walkin_start_time: z.string().nullish(),
  walkin_end_time: z.string().nullish(),
  walkin_venue: z.string().nullish(),
  walkin_contact_phone: z.string().nullish(),
});

const jobPage = z.object({
  jobs: z.array(jobSummary),
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
});

export type JobSummary = z.infer<typeof jobSummary>;

const taxonomy = z.object({ slug: z.string(), name_en: z.string(), name_hi: z.string().nullish() });
export const listSectors = (signal: AbortSignal) => getApi("/api/jobs/sectors", z.object({ sectors: z.array(taxonomy) }), signal);
export const listCategories = (signal: AbortSignal) => getApi("/api/jobs/categories", z.object({ categories: z.array(taxonomy.extend({ sector_slug: z.string().nullable() })) }), signal);

export function searchJobs(filters: JobFilters, page: number, signal: AbortSignal) {
  const query = new URLSearchParams({ page: String(page), limit: "20" });
  if (filters.role) query.set("q", filters.role);
  if (filters.city) query.set("location", filters.city);
  if (filters.type) query.set("job_type", filters.type);
  if (filters.salary) query.set("salary_min", filters.salary);
  if (filters.salaryMax) query.set("salary_max", filters.salaryMax);
  if (filters.experience) query.set("experience", filters.experience);
  if (filters.sector) query.set("sector", filters.sector);
  if (filters.category) query.set("category", filters.category);
  if (filters.urgency) query.set("joining_urgency", filters.urgency);
  if (filters.sort) query.set("sort", filters.sort);
  if (filters.near) {
    query.set("sort", "nearest");
    query.set("lat", String(filters.near.lat));
    query.set("lng", String(filters.near.lng));
  }
  return getApi(`/api/jobs?${query}`, jobPage, signal);
}

export function readJob(id: number, signal: AbortSignal) {
  return getApi(`/api/jobs/${id}`, z.object({ job: jobDetails }), signal);
}

export function parseJobId(value: string | string[] | undefined) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return undefined;
  const id = Number(value);
  return id > 0 && Number.isSafeInteger(id) ? id : undefined;
}
