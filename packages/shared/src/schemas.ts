import { z } from "zod";
import {
  ROLES,
  APPLICATION_STATUSES,
  JOB_TYPES,
  JOB_STATUSES,
  VERIFICATION_STATUSES,
  PAYMENT_TYPES,
  NOTIFICATION_TYPES,
  FEATURE_TYPES,
  COMMISSION_EVENTS,
  PLAN_TYPES,
  LOCALES,
} from "./enums";

// -------- Auth --------

// KYC details collected during ARC (Authorized Registration Center) registration.
// Required when role === 'registration_partner'.
export const ArcKycSchema = z.object({
  center_name: z.string().min(2).max(255),
  address: z.string().min(10),
  aadhar_number: z.string().length(12).regex(/^\d{12}$/, "Aadhaar must be 12 digits"),
  center_reg_number: z.string().max(100).optional(),
  gst_number: z
    .string()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, "Invalid GSTIN format")
    .optional()
    .or(z.literal("")),
  center_photo: z.string().optional(), // base64 data-URL
});
export type ArcKycInput = z.infer<typeof ArcKycSchema>;

export const RegisterSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  mobile: z.string().min(7).max(15),
  password: z.string().min(6).optional(),
  role: z.enum(ROLES).default("candidate"),
  locale: z.enum(LOCALES).optional(),
  // Short-lived JWT returned by POST /auth/verify-otp. /register rejects the
  // request if absent, expired, tampered, or signed for a different mobile.
  signup_token: z.string().min(10),
  // Present only when role === 'registration_partner'
  arc_kyc: ArcKycSchema.optional(),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const SendOtpSchema = z.object({
  mobile: z.string().min(7).max(15),
  // User-selected delivery channel. "whatsapp" is the default; "voice" is the
  // fallback shown behind the "Don't have WhatsApp?" link on /register.
  channel: z.enum(["whatsapp", "voice"]).optional(),
});
export const VerifyOtpSchema = z.object({
  mobile: z.string().min(7).max(15),
  otp: z.string().length(6),
});

// -------- Candidate --------
export const CandidateProfileSchema = z.object({
  education: z.string().optional(),
  experience_years: z.number().int().min(0).max(60).optional(),
  skills: z.array(z.string()).default([]),
  current_location: z.string().optional(),
  preferred_location: z.string().optional(),
  expected_salary: z.number().int().min(0).optional(),
});
export type CandidateProfileInput = z.infer<typeof CandidateProfileSchema>;

// -------- Employer --------
export const EmployerProfileSchema = z.object({
  company_name: z.string().min(2),
  company_description: z.string().optional(),
  industry: z.string().optional(),
  company_logo: z.string().url().optional(),
  website: z.string().url().optional(),
  location: z.string().optional(),
});
export type EmployerProfileInput = z.infer<typeof EmployerProfileSchema>;

// -------- Job --------
export const JobSchema = z.object({
  job_title: z.string().min(3),
  job_description: z.string().min(20),
  salary_min: z.number().int().min(0),
  salary_max: z.number().int().min(0),
  experience_required: z.number().int().min(0).max(60),
  skills_required: z.array(z.string()).min(1),
  location: z.string().min(2),
  job_type: z.enum(JOB_TYPES),
  sector_id: z.number().int().positive().optional().nullable(),
  category_id: z.number().int().positive().optional().nullable(),
  // Walk-in specific fields (only required when job_type === 'walk_in')
  walkin_start_date:    z.string().optional().nullable(),  // YYYY-MM-DD
  walkin_end_date:      z.string().optional().nullable(),
  walkin_start_time:    z.string().optional().nullable(),  // HH:MM
  walkin_end_time:      z.string().optional().nullable(),
  walkin_venue:         z.string().max(500).optional().nullable(),
  walkin_contact_name:  z.string().max(100).optional().nullable(),
  walkin_contact_phone: z.string().max(20).optional().nullable(),
}).superRefine((data, ctx) => {
  if (data.job_type === "walk_in") {
    if (!data.walkin_start_date) ctx.addIssue({ code: "custom", path: ["walkin_start_date"], message: "Walk-in start date is required" });
    if (!data.walkin_venue) ctx.addIssue({ code: "custom", path: ["walkin_venue"], message: "Walk-in venue is required" });
  }
});
export type JobInput = z.infer<typeof JobSchema>;

export const JobSearchSchema = z.object({
  q: z.string().optional(),
  location: z.string().optional(),
  salary_min: z.coerce.number().optional(),
  salary_max: z.coerce.number().optional(),
  experience: z.coerce.number().optional(),
  job_type: z.enum(JOB_TYPES).optional(),
  sector: z.string().optional(),    // sector slug
  category: z.string().optional(),  // category slug
  // Near Me
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  radius_km: z.coerce.number().min(1).max(200).default(25),
  sort: z.enum(["recent", "salary_desc", "salary_asc", "nearest"]).default("recent"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

// -------- Applications --------
export const ApplicationActionSchema = z.object({
  application_id: z.number().int(),
});
export const ScheduleInterviewSchema = z.object({
  candidate_id: z.number().int(),
  application_id: z.number().int(),
  date: z.string(), // ISO datetime
  mode: z.enum(["online", "offline", "phone"]),
  location: z.string().optional(),
  link: z.string().url().optional(),
});

// -------- Entitlements (Pricing v2) --------
export const UnlockContactSchema = z.object({ candidate_id: z.number().int() });
export const DownloadCvSchema = z.object({ candidate_id: z.number().int() });

// -------- Assisted Hiring leads (Contact Us) --------
export const AssistedHiringLeadSchema = z.object({
  side: z.enum(["employer", "candidate"]),
  name: z.string().min(2),
  company: z.string().optional(),
  mobile: z.string().min(7).max(15),
  email: z.string().email().optional(),
  message: z.string().max(2000).optional(),
});
export type AssistedHiringLeadInput = z.infer<typeof AssistedHiringLeadSchema>;

// -------- Payment --------
export const CreateOrderSchema = z.object({
  plan_id: z.number().int().optional(),
  payment_type: z.enum(PAYMENT_TYPES),
  meta: z.record(z.any()).optional(),
});

export const VerifyPaymentSchema = z.object({
  razorpay_order_id: z.string(),
  razorpay_payment_id: z.string(),
  razorpay_signature: z.string(),
  payment_id: z.number().int(),
});

// -------- Admin --------
export const VerifyEmployerSchema = z.object({ employer_id: z.number().int() });
export const BanUserSchema = z.object({ user_id: z.number().int(), reason: z.string().optional() });
export const ApproveJobSchema = z.object({ job_id: z.number().int() });
export const FeatureJobSchema = z.object({
  job_id: z.number().int(),
  feature_type: z.enum(FEATURE_TYPES),
  duration_days: z.number().int().min(1).max(365),
});

// -------- Partner --------
export const PartnerRegisterCandidateSchema = z.object({
  name: z.string(),
  mobile: z.string(),
  email: z.string().email(),
  skills: z.array(z.string()).default([]),
  location: z.string().optional(),
});

export const PartnerEmployerLeadSchema = z.object({
  company_name: z.string(),
  hr_name: z.string(),
  mobile: z.string(),
  industry: z.string().optional(),
  location: z.string().optional(),
});

export const PartnerWithdrawSchema = z.object({
  amount: z.number().positive(),
  bank_details: z.object({
    account_holder: z.string(),
    account_number: z.string(),
    ifsc: z.string(),
    bank_name: z.string().optional(),
  }),
});

