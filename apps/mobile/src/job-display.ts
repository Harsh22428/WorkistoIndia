import { JOB_TYPES } from "@workisto/shared";
import type { JobSummary, JobType } from "./jobs";
import type { useLocale } from "./locale";

type JobLocale = ReturnType<typeof useLocale>;

export function salary(job: JobSummary, { locale, text, language }: JobLocale) {
  const min = job.salary_min && job.salary_min > 0 ? job.salary_min : null;
  const max = job.salary_max && job.salary_max > 0 ? job.salary_max : null;
  if (min === null && max === null) return text.salaryUnknown;
  const format = new Intl.NumberFormat(locale, { style: "currency", currency: "INR", maximumFractionDigits: 0 });
  const values = Array.from(new Set([min, max].filter((value) => value !== null))).map((value) => format.format(value));
  const period = job.salary_period === "daily" ? (language === "hi" ? "प्रतिदिन" : "/day") : job.salary_period === "yearly" ? text.yearly : job.salary_period === "monthly" ? text.monthly : null;
  return [values.join("–"), period].filter(Boolean).join(" ");
}

export function jobTypeLabel(jobType: JobSummary["job_type"], { text }: JobLocale) {
  return JOB_TYPES.includes(jobType as JobType) ? text[jobType as JobType] : null;
}

export function dateLabel(value: string | null | undefined, locale: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(date);
}

export function timeRange(start?: string | null, end?: string | null) {
  return [start, end].filter((value) => value && /^\d{2}:\d{2}/.test(value)).map((value) => value!.slice(0, 5)).join(" – ");
}
