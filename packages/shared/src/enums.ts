export const ROLES = [
  "candidate",
  "employer",
  "admin",
  "registration_partner",
  "bd_partner",
] as const;
export type Role = (typeof ROLES)[number];

// Roles a user is allowed to SELF-REGISTER as. "admin" is intentionally
// excluded — admin accounts are provisioned out-of-band, never via public
// signup/sync. Used by RegisterSchema and the /auth/sync provisioning path to
// block privilege escalation.
export const SIGNUP_ROLES = [
  "candidate",
  "employer",
  "registration_partner",
  "bd_partner",
] as const;
export type SignupRole = (typeof SIGNUP_ROLES)[number];

export const USER_STATUSES = ["active", "suspended", "pending"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const APPLICATION_STATUSES = [
  "applied",
  "viewed",
  "shortlisted",
  "rejected",
  "hired",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const JOINING_URGENCIES = ["immediate", "within_week", "within_month", "flexible"] as const;
export type JoiningUrgency = (typeof JOINING_URGENCIES)[number];
export const joiningLabels: Record<JoiningUrgency, { en: string; hi: string }> = {
  immediate: { en: "Immediate", hi: "तुरंत" },
  within_week: { en: "Within a week", hi: "एक सप्ताह में" },
  within_month: { en: "Within a month", hi: "एक महीने में" },
  flexible: { en: "Flexible", hi: "सुविधानुसार" },
};

export const JOB_TYPES = [
  "full_time",
  "part_time",
  "contract",
  "internship",
  "walk_in",
] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const JOB_STATUSES = ["active", "closed", "expired", "pending_approval"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

// Job post enhancements (migration 0021) — richer, optional listing fields.
export const WORK_MODES = ["onsite", "wfh", "hybrid"] as const;
export type WorkMode = (typeof WORK_MODES)[number];

// Salary entered per-month by default; existing pre-0021 rows are 'yearly'.
export const SALARY_PERIODS = ["monthly", "yearly", "daily"] as const;
export type SalaryPeriod = (typeof SALARY_PERIODS)[number];

// Who the job targets on the experience axis.
export const EXPERIENCE_LEVELS = ["fresher", "experienced", "both"] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

// When a security deposit (if any) is collected from the candidate.
export const DEPOSIT_TIMINGS = ["before_joining", "at_joining", "after_joining"] as const;
export type DepositTiming = (typeof DEPOSIT_TIMINGS)[number];

export const VERIFICATION_STATUSES = ["pending", "verified", "rejected"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

// Candidate profile wizard (migration 0026).
export const GENDERS = ["male", "female", "other"] as const;
export type Gender = (typeof GENDERS)[number];

// Whether the candidate has prior work experience — drives whether the
// Experience wizard step asks for work history or just a summary.
export const CANDIDATE_TYPES = ["fresher", "experienced"] as const;
export type CandidateType = (typeof CANDIDATE_TYPES)[number];

// Only employers pay. Candidate plans/services and the ARC activation fee
// were removed (0041); their values remain in the DB enum for old rows.
export const PAYMENT_TYPES = [
  "employer_credits",
  "featured_job",
  "plan_subscription",
] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

// Pricing v2 — employer credit cost table. Credit-based tiers (Smart Choice,
// Corporate Choice) and "use credits to unlock" on Most Popular deduct these.
export const EMPLOYER_CREDIT_COST = {
  job_post: 9,
  number_unlock: 1,
  cv_download: 2,
} as const;

// Employer plan tier keys.
export const EMPLOYER_TIERS = ["free", "basic", "standard", "most_popular", "smart", "corporate", "assisted"] as const;
export type EmployerTier = (typeof EMPLOYER_TIERS)[number];

export const PAYMENT_STATUSES = ["pending", "success", "failed"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PLAN_TYPES = ["candidate", "employer"] as const;
export type PlanType = (typeof PLAN_TYPES)[number];

export const NOTIFICATION_TYPES = [
  "job_alert",
  "application_update",
  "profile_view",
  "interview",
  "system",
  "walkin_alert",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const FEATURE_TYPES = ["homepage", "top_search", "urgent"] as const;
export type FeatureType = (typeof FEATURE_TYPES)[number];

export const COMMISSION_EVENTS = [
  "candidate_registration",
  "verified_profile",
  "placement",
  "employer_package",
  "referral",
] as const;
export type CommissionEvent = (typeof COMMISSION_EVENTS)[number];

export const COMMISSION_STATUSES = ["pending", "paid"] as const;
export type CommissionStatus = (typeof COMMISSION_STATUSES)[number];

export const LOCALES = ["en", "hi"] as const;
export type Locale = (typeof LOCALES)[number];
