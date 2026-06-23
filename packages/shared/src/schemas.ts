import { z } from "zod";
import { normalizeIndianMobile } from "./phone";
import {
  ROLES,
  SIGNUP_ROLES,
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

// Validates a 10-digit Indian mobile (entered with or without a +91/91/0 prefix
// and any spaces/dashes) and NORMALIZES it to E.164 (+91XXXXXXXXXX). Use this
// for every user-facing mobile input so storage and login lookups are exact.
export const IndianMobileSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const normalized = normalizeIndianMobile(v);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid 10-digit Indian mobile number",
      });
      return z.NEVER;
    }
    return normalized;
  });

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
  mobile: IndianMobileSchema,
  password: z.string().min(6).optional(),
  // SIGNUP_ROLES excludes "admin" — clients can never self-register as admin.
  role: z.enum(SIGNUP_ROLES).default("candidate"),
  locale: z.enum(LOCALES).optional(),
  // Mobile OTP proof (JWT from POST /auth/verify-otp). Required only when the
  // server has REQUIRE_MOBILE_OTP enabled — OFF during the email-only launch
  // phase while WhatsApp Business verification is pending. When present it is
  // validated (rejected if expired, tampered, or signed for a different mobile).
  signup_token: z.string().min(10).optional(),
  // Email OTP proof (JWT from POST /auth/verify-email-otp, sent via Resend).
  // Always required — email verification is the primary signup gate at launch.
  email_token: z.string().min(10),
  // Present only when role === 'registration_partner'
  arc_kyc: ArcKycSchema.optional(),
  // Optional employer referral code (e.g. "EMP42"). When a new employer signs up
  // with another employer's code, the referrer is credited on the new
  // employer's first paid purchase. Ignored for non-employer roles.
  referral_code: z.string().trim().max(32).optional(),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});
export type LoginInput = z.infer<typeof LoginSchema>;

// Password login by EITHER email or mobile number. `identifier` is resolved to
// an email server-side (mobile → users.email) before signing in. Candidates,
// employers, and ARC partners all use this single endpoint.
export const LoginIdentifierSchema = z.object({
  identifier: z.string().min(3).max(255),
  password: z.string().min(6),
});
export type LoginIdentifierInput = z.infer<typeof LoginIdentifierSchema>;

// Optional URL field: empty HTML inputs send "" which fails z.string().url().
// Normalize ""/undefined to null so blank optional URLs are accepted (and stored
// as NULL) instead of 400-ing the whole request.
const optionalUrl = z.preprocess(
  (v) => (v === "" || v == null ? null : v),
  z.string().url().nullable().optional(),
);

export const SendOtpSchema = z.object({
  mobile: IndianMobileSchema,
  // User-selected delivery channel. "whatsapp" is the default; "voice" is the
  // fallback shown behind the "Don't have WhatsApp?" link on /register.
  channel: z.enum(["whatsapp", "voice"]).optional(),
});
export const VerifyOtpSchema = z.object({
  mobile: IndianMobileSchema,
  otp: z.string().length(6),
});

// Email OTP (Resend) — the primary signup verification during the email-only
// launch phase. Mirrors the mobile OTP schemas.
export const SendEmailOtpSchema = z.object({
  email: z.string().email(),
  // "signup" (default) gates registration; "reset" drives forgot-password.
  // Only changes the email copy — the code mechanics are identical.
  purpose: z.enum(["signup", "reset"]).optional(),
});
export const VerifyEmailOtpSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6),
});

// Forgot/reset password — the user proves ownership of the email with a fresh
// email OTP (same Resend flow as signup) and sets a new password in one call.
export const ResetPasswordSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6),
  password: z.string().min(6),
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
  company_logo: optionalUrl,
  website: optionalUrl,
  location: z.string().optional(),
});
export type EmployerProfileInput = z.infer<typeof EmployerProfileSchema>;

// -------- Job --------
// Optional DATE/TIME field: empty HTML inputs send "" which Postgres can't cast
// to date/time — normalize "" (and undefined) to null before validation.
const optionalDateTime = z.preprocess(
  (v) => (v === "" || v == null ? null : v),
  z.string().nullable().optional(),
);

// Base object (no refinement) — kept separate so callers can derive a partial
// schema for PATCH/PUT updates. `.superRefine()` returns a ZodEffects, which has
// no `.partial()`, so update endpoints must use JobUpdateSchema below.
export const JobBaseSchema = z.object({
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
  // Walk-in specific fields (only required when job_type === 'walk_in').
  // Empty HTML date/time inputs arrive as "" — coerce to null, because Postgres
  // rejects "" for DATE/TIME columns ("invalid input syntax for type date").
  walkin_start_date:    optionalDateTime,  // YYYY-MM-DD
  walkin_end_date:      optionalDateTime,
  walkin_start_time:    optionalDateTime,  // HH:MM
  walkin_end_time:      optionalDateTime,
  walkin_venue:         z.string().max(500).optional().nullable(),
  walkin_contact_name:  z.string().max(100).optional().nullable(),
  walkin_contact_phone: z.string().max(20).optional().nullable(),
});

// Cross-field rule: walk-in jobs need a start date + venue. Used for CREATE.
const walkinRefine = (data: { job_type?: string; walkin_start_date?: string | null; walkin_venue?: string | null }, ctx: z.RefinementCtx) => {
  if (data.job_type === "walk_in") {
    if (!data.walkin_start_date) ctx.addIssue({ code: "custom", path: ["walkin_start_date"], message: "Walk-in start date is required" });
    if (!data.walkin_venue) ctx.addIssue({ code: "custom", path: ["walkin_venue"], message: "Walk-in venue is required" });
  }
};

export const JobSchema = JobBaseSchema.superRefine(walkinRefine);
export type JobInput = z.infer<typeof JobSchema>;

// Partial schema for PUT/PATCH /jobs/:id. Only the provided fields are validated,
// and the walk-in rule still fires if job_type is being set to 'walk_in'.
export const JobUpdateSchema = JobBaseSchema.partial().superRefine(walkinRefine);
export type JobUpdateInput = z.infer<typeof JobUpdateSchema>;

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
  link: optionalUrl,
});

// -------- Entitlements (Pricing v2) --------
export const UnlockContactSchema = z.object({ candidate_id: z.number().int() });
export const DownloadCvSchema = z.object({ candidate_id: z.number().int() });

// -------- Assisted Hiring leads (Contact Us) --------
export const AssistedHiringLeadSchema = z.object({
  side: z.enum(["employer", "candidate"]),
  name: z.string().min(2),
  company: z.string().optional(),
  mobile: IndianMobileSchema,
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
  mobile: IndianMobileSchema,
  email: z.string().email(),
  skills: z.array(z.string()).default([]),
  location: z.string().optional(),
});

export const PartnerEmployerLeadSchema = z.object({
  company_name: z.string(),
  hr_name: z.string(),
  mobile: IndianMobileSchema,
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

