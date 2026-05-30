export const ROLES = [
  "candidate",
  "employer",
  "admin",
  "registration_partner",
  "bd_partner",
] as const;
export type Role = (typeof ROLES)[number];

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

export const JOB_TYPES = [
  "full_time",
  "part_time",
  "contract",
  "internship",
] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const JOB_STATUSES = ["active", "closed", "expired", "pending_approval"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const VERIFICATION_STATUSES = ["pending", "verified", "rejected"] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const PAYMENT_TYPES = [
  "profile_boost",
  "resume_service",
  "employer_credits",
  "featured_job",
  "resume_generator",
  "resume_analyzer",
  "interview_prep",
  "career_boost_pack",
] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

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
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const BOOST_LEVELS = ["basic", "premium"] as const;
export type BoostLevel = (typeof BOOST_LEVELS)[number];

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

export const ADMIN_ROLES = ["super_admin", "moderator", "support"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const LOCALES = ["en", "hi"] as const;
export type Locale = (typeof LOCALES)[number];
