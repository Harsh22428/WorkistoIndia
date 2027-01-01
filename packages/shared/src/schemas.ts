import { RemoteJobSchema } from "./remoteJob";
import { z } from "zod";
import { normalizeIndianMobile } from "./phone";
import {
  SIGNUP_ROLES,
  JOB_TYPES, JOINING_URGENCIES,
  PAYMENT_TYPES,
  FEATURE_TYPES,
  LOCALES,
  WORK_MODES,
  SALARY_PERIODS,
  EXPERIENCE_LEVELS,
  DEPOSIT_TIMINGS,
  GENDERS,
  CANDIDATE_TYPES,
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
// Identity is proven the same way as BD partners (0029): Aadhaar number +
// card photo and PAN number + card photo, all mandatory at registration.
export const ArcKycSchema = z.object({
  center_name: z.string().min(2).max(255),
  address: z.string().min(10),
  aadhar_number: z.string().length(12).regex(/^\d{12}$/, "Aadhaar must be 12 digits"),
  // Both faces of the Aadhaar card: identity details are on the front, the
  // address and QR on the back. Captured separately so neither is cropped out
  // to fit one image under the size cap.
  aadhar_front_photo: z.string().min(1, "Aadhaar front photo is required"), // base64 data-URL
  // Optional: a single image showing the whole card can be uploaded in the
  // front slot, so demanding a second file would block a valid submission.
  aadhar_back_photo: z.string().optional().or(z.literal("")),
  pan_number: z
    .string()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "Invalid PAN format (e.g. ABCDE1234F)"),
  pan_photo: z.string().min(1, "PAN card photo is required"), // base64 data-URL
  // Image of the centre's business registration document (CSC certificate,
  // Shops & Estab. licence, etc.). Required — this is what proves the centre
  // is a real business now that the centre photo was dropped.
  business_reg_photo: z.string().min(1, "Business registration document is required"), // base64 data-URL
  center_reg_number: z.string().max(100).optional(),
  gst_number: z
    .string()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, "Invalid GSTIN format")
    .optional()
    .or(z.literal("")),
});
export type ArcKycInput = z.infer<typeof ArcKycSchema>;

// KYC details collected during BD (Business Development) Partner registration.
// Required when role === 'bd_partner'. BD partners are field-sales bringing
// employers in, so identity is proven with Aadhaar + PAN and payout/bank
// details are captured up front (company/GST optional for individual partners).
export const BdKycSchema = z.object({
  area_of_operation: z.string().min(2).max(255),
  aadhar_number: z.string().length(12).regex(/^\d{12}$/, "Aadhaar must be 12 digits"),
  // Both faces — see the ARC schema above for why they are separate.
  aadhar_front_photo: z.string().min(1, "Aadhaar front photo is required"), // base64 data-URL
  // Optional: a single image showing the whole card can be uploaded in the
  // front slot, so demanding a second file would block a valid submission.
  aadhar_back_photo: z.string().optional().or(z.literal("")),
  pan_number: z
    .string()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "Invalid PAN format (e.g. ABCDE1234F)"),
  pan_photo: z.string().min(1, "PAN card photo is required"), // base64 data-URL
  company_name: z.string().max(255).optional().or(z.literal("")),
  gst_number: z
    .string()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, "Invalid GSTIN format")
    .optional()
    .or(z.literal("")),
  bank_account_name: z.string().max(255).optional().or(z.literal("")),
  bank_account_number: z.string().max(34).optional().or(z.literal("")),
  bank_ifsc: z
    .string()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC code")
    .optional()
    .or(z.literal("")),
});
export type BdKycInput = z.infer<typeof BdKycSchema>;

// Draft variants used by POST /partner/kyc, where a partner finishes (or
// resumes) KYC after signup. Every field is optional so a partner can save what
// they have and come back for the rest — each value that IS supplied is still
// validated by the rules above, and the server decides whether the merged row
// is complete (apps/api/src/services/partnerKyc.ts). Registration itself still
// requires the full set via ArcKycSchema / BdKycSchema.
export const ArcKycDraftSchema = ArcKycSchema.partial();
export type ArcKycDraftInput = z.infer<typeof ArcKycDraftSchema>;

export const BdKycDraftSchema = BdKycSchema.partial();
export type BdKycDraftInput = z.infer<typeof BdKycDraftSchema>;

export const RegisterSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  mobile: IndianMobileSchema,
  password: z.string().min(6).optional(),
  // SIGNUP_ROLES excludes "admin" — clients can never self-register as admin.
  role: z.enum(SIGNUP_ROLES).default("candidate"),
  locale: z.enum(LOCALES).optional(),
  // Mobile OTP proof (JWT from POST /auth/verify-otp). This is the PRIMARY
  // signup proof — codes are delivered over WhatsApp (Meta Cloud API). When
  // present it is validated (rejected if expired, tampered, or signed for a
  // different mobile).
  signup_token: z.string().min(10).optional(),
  // Email OTP proof (JWT from POST /auth/verify-email-otp, sent via Resend).
  // Used as the FALLBACK when WhatsApp delivery fails or the user has no
  // WhatsApp. /register requires AT LEAST ONE of signup_token / email_token —
  // that "at least one" rule is enforced in the route, not the schema, so the
  // error code can distinguish the two channels.
  email_token: z.string().min(10).optional(),
  // Present only when role === 'registration_partner'
  arc_kyc: ArcKycSchema.optional(),
  // Present only when role === 'bd_partner'
  bd_kyc: BdKycSchema.optional(),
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

// Profile completion wizard (migration 0026) — one repeatable entry in
// "Additional Education" (diploma / certification / professional course).
export const AdditionalEducationEntrySchema = z.object({
  course_name: z.string().min(1).max(255),
  institute_name: z.string().min(1).max(255),
  completion_year: z.number().int().min(1950).max(2100).optional(),
});
export type AdditionalEducationEntry = z.infer<typeof AdditionalEducationEntrySchema>;

// One repeatable entry in the "Experienced" branch of the Experience step.
export const WorkExperienceEntrySchema = z.object({
  company_name: z.string().min(1).max(255),
  job_title: z.string().min(1).max(255),
  employment_type: z.string().max(50).optional(),
  is_current: z.boolean().default(false),
  location: z.string().max(255).optional(),
  start_date: z.string(), // ISO date
  end_date: z.string().optional(), // ISO date — omitted/ignored when is_current
  exp_years: z.number().int().min(0).max(60).optional(),
  exp_months: z.number().int().min(0).max(11).optional(),
  description: z.string().max(2000).optional(),
}).refine((v) => v.is_current || !!v.end_date, {
  message: "end_date is required unless is_current is true",
  path: ["end_date"],
});
export type WorkExperienceEntry = z.infer<typeof WorkExperienceEntrySchema>;

// One preferred work location — wizard step 6 (Locations). State comes from
// the strict INDIAN_STATES dropdown; city is suggested from that state's
// districts but free-typable (same rule as job posts, migration 0021).
export const PreferredLocationSchema = z.object({
  state: z.string().trim().min(1).max(120),
  city: z.string().trim().min(1).max(120),
});
export type PreferredLocation = z.infer<typeof PreferredLocationSchema>;

// Step 1 — Personal Details. name/email/mobile already exist on `users` from
// registration; this covers the fields collected fresh by the wizard. Photo
// is uploaded separately via a multipart endpoint, not through this schema.
export const PersonalDetailsSchema = z.object({
  name: z.string().min(2).max(255).optional(),
  dob: z.string().refine((v) => new Date(v) <= new Date(), "Date of birth cannot be in the future"),
  gender: z.enum(GENDERS),
  current_location: z.string().min(1),
});
export type PersonalDetailsInput = z.infer<typeof PersonalDetailsSchema>;

// Step 2 — Education Details.
export const EducationDetailsSchema = z.object({
  highest_qualification: z.string().min(1).max(255),
  branch_specialization: z.string().max(255).optional(),
  college_name: z.string().max(255).optional(),
  additional_education: z.array(AdditionalEducationEntrySchema).max(10).default([]),
});
export type EducationDetailsInput = z.infer<typeof EducationDetailsSchema>;

// Step 3 — Professional Summary & Experience. Fresher candidates skip
// work_experiences entirely; experienced candidates add 1+ entries.
export const ExperienceDetailsSchema = z.object({
  candidate_type: z.enum(CANDIDATE_TYPES),
  professional_summary: z.string().max(2000).optional(),
  work_experiences: z.array(WorkExperienceEntrySchema).max(15).default([]),
}).refine((v) => v.candidate_type === "fresher" || v.work_experiences.length > 0, {
  message: "Add at least one work experience",
  path: ["work_experiences"],
});
export type ExperienceDetailsInput = z.infer<typeof ExperienceDetailsSchema>;

// Generic profile update — backs the single PUT /candidate/profile endpoint
// that every wizard step (and the legacy flat editor) saves through. All
// fields optional since each step only sends its own slice.
export const CandidateProfileSchema = z.object({
  // name lives on `users`, not `candidate_profiles` — the API route pulls it
  // out and updates `users` separately. Included here so the wizard's
  // Personal Details step can save it through the same generic endpoint.
  name: z.string().min(2).max(255).optional(),
  education: z.string().optional(),
  experience_years: z.number().int().min(0).max(60).optional(),
  // optional (NOT .default([])) — this schema backs a partial-update PUT, so a
  // missing key must mean "leave the column alone", not "wipe it empty".
  skills: z.array(z.string()).optional(),
  current_location: z.string().optional(),
  preferred_location: z.string().optional(),
  // Up to 3 preferred work locations (wizard step 6). The API derives the
  // legacy preferred_location display string from this array on save.
  preferred_locations: z.array(PreferredLocationSchema).max(3).optional(),
  expected_salary: z.number().int().min(0).optional(),
  // Job Type Preferences — job_categories the candidate has worked in before
  // vs wants to work in next. Two separate arrays since these can differ.
  // Legacy: the wizard now collects free-text preferred_jobs instead, but the
  // columns remain readable/writable for old clients.
  experience_category_ids: z.array(z.number().int()).max(10).optional(),
  preferred_category_ids: z.array(z.number().int()).max(10).optional(),
  // Up to 10 free-text preferred job titles (wizard Job type step).
  preferred_jobs: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
  // Profile completion wizard fields (migration 0026).
  dob: z.string().optional(),
  gender: z.enum(GENDERS).optional(),
  highest_qualification: z.string().optional(),
  branch_specialization: z.string().optional(),
  college_name: z.string().optional(),
  additional_education: z.array(AdditionalEducationEntrySchema).max(10).optional(),
  candidate_type: z.enum(CANDIDATE_TYPES).optional(),
  professional_summary: z.string().max(2000).optional(),
  work_experiences: z.array(WorkExperienceEntrySchema).max(15).optional(),
  // Count of wizard steps completed: Personal, Education, Experience, Job
  // Type (incl. locations), Skills (0 = none, 5 = all done). Max stays 6 so
  // legacy clients that still send the old standalone Locations step don't 400.
  onboarding_step: z.number().int().min(0).max(6).optional(),
});
export type CandidateProfileInput = z.infer<typeof CandidateProfileSchema>;

// -------- Employer --------
export const EmployerProfileSchema = z.object({
  company_name: z.string().min(2),
  company_description: z.string().optional(),
  industry: z.string().optional(),
  // The logo is not client-settable here — it is set by POST
  // /employer/logo-upload (file upload) and cleared by DELETE /employer/logo,
  // so a plain profile save can never blow it away with a stale/typed value.
  website: optionalUrl,
  // Full postal address of the company (street, area, city, state, PIN). Kept
  // on the `location` column for backwards compatibility with job listings.
  location: z.string().max(500).optional(),
  // Optional: the person/role posting jobs on behalf of the company
  // (e.g. "HR Manager", "Founder"). Empty string normalised to null.
  poster_designation: z.preprocess(
    (v) => (v === "" || v == null ? null : v),
    z.string().max(120).nullable().optional(),
  ),
});
export type EmployerProfileInput = z.infer<typeof EmployerProfileSchema>;

// -------- Job --------
export const ScreeningQuestionSchema = z.object({
  id: z.string().uuid(),
  prompt: z.string().trim().min(3).max(240),
  required: z.boolean(),
});
export type ScreeningQuestion = z.infer<typeof ScreeningQuestionSchema>;

const ScreeningQuestionsSchema = z.array(ScreeningQuestionSchema).max(8).refine(
  (items) => new Set(items.map((item) => item.id)).size === items.length, "Each screening question must have a unique ID",
);

export const ApplyForJobSchema = z.object({
  job_id: z.number().int().positive().safe(),
  screening_version: z.number().int().nonnegative().optional(),
  answers: z.array(z.object({ question_id: z.string().uuid(), answer: z.string().trim().min(1).max(500) })).max(8).default([]),
});
// Optional DATE/TIME field: empty HTML inputs send "" which Postgres can't cast
// to date/time — normalize "" (and undefined) to null before validation.
const optionalDateTime = z.preprocess(
  (v) => (v === "" || v == null ? null : v),
  z.string().nullable().optional(),
);

// Base object (no refinement) — kept separate so callers can derive a partial
// schema for PATCH/PUT updates. `.superRefine()` returns a ZodEffects, which has
// no `.partial()`, so update endpoints must use JobUpdateSchema below.
// Optional free-text field: "" → null so blank optionals store as NULL.
const optionalText = (max: number) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), z.string().max(max).nullable().optional());

import { ContractTermsSchema } from "./contract";

export const JobBaseSchema = z.object({
  contract_terms: ContractTermsSchema.nullish(),
  job_title: z.string().min(3),
  job_description: z.string().min(20),
  screening_questions: ScreeningQuestionsSchema.optional(),
  salary_min: z.number().int().min(0),
  salary_max: z.number().int().min(0),
  // Monthly by default (Pricing/UX 0021). Existing rows are 'yearly'.
  salary_period: z.enum(SALARY_PERIODS).default("monthly"),
  // Legacy single "years" field — kept for back-compat search/filters. The form
  // derives it from experience_min_months. The richer range lives below.
  experience_required: z.number().int().min(0).max(60).default(0),
  experience_type: z.enum(EXPERIENCE_LEVELS).default("experienced"),
  experience_min_months: z.number().int().min(0).max(720).optional().nullable(),
  experience_max_months: z.number().int().min(0).max(720).optional().nullable(),
  skills_required: z.array(z.string()).min(1),
  // Legacy composed "City, State" string — kept so search/geocode keep working.
  location: z.string().min(2),
  // Precise location (0021): typed area + selected city/state.
  area_address: optionalText(300),
  city: optionalText(120),
  state: optionalText(120),
  joining_urgency: z.enum(JOINING_URGENCIES).nullish(),
  job_type: z.enum(JOB_TYPES),
  // Number of openings for this role.
  vacancies: z.number().int().min(1).max(9999).default(1),
  // Where the work happens.
  work_mode: z.enum(WORK_MODES).default("onsite"),
  remote_details: RemoteJobSchema.nullish(),
  // Incentives / extra benefits (e.g. "Food", "Insurance", "Accommodation").
  benefits: z.array(z.string()).default([]),
  // Job timing + week structure.
  shift_start:  optionalDateTime,  // HH:MM
  shift_end:    optionalDateTime,  // HH:MM
  working_days: optionalText(120), // e.g. "Mon – Sat"
  weekly_off:   optionalText(120), // e.g. "Sunday"
  // Documents/equipment the candidate must bring at joining.
  joining_requirements: z.array(z.string()).default([]),
  // Security deposit (rare; gated by an anti-fraud disclaimer in the UI).
  has_deposit: z.boolean().default(false),
  deposit_amount: z.number().int().min(0).max(10000000).optional().nullable(),
  deposit_reason: optionalText(500),
  deposit_timing: z.enum(DEPOSIT_TIMINGS).optional().nullable(),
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

// Cross-field rules: walk-in jobs need a start date + venue; a job that charges
// a security deposit must say how much and when. Used for CREATE (and UPDATE).
const walkinRefine = (
  data: {
    work_mode?: string;
    remote_details?: unknown;
    job_type?: string;
    walkin_start_date?: string | null;
    walkin_venue?: string | null;
    has_deposit?: boolean;
    deposit_amount?: number | null;
    deposit_timing?: string | null;
  },
  ctx: z.RefinementCtx,
) => {
  if (data.work_mode === "wfh" && !data.remote_details)
    ctx.addIssue({ code: "custom", path: ["remote_details"], message: "Complete the work from home requirements." });
  if (data.remote_details && data.work_mode !== "wfh")
    ctx.addIssue({ code: "custom", path: ["work_mode"], message: "Select work from home to supply remote details." });
  if (data.job_type === "walk_in") {
    if (!data.walkin_start_date) ctx.addIssue({ code: "custom", path: ["walkin_start_date"], message: "Walk-in start date is required" });
    if (!data.walkin_venue) ctx.addIssue({ code: "custom", path: ["walkin_venue"], message: "Walk-in venue is required" });
  }
  if (data.has_deposit) {
    if (!data.deposit_amount || data.deposit_amount <= 0) ctx.addIssue({ code: "custom", path: ["deposit_amount"], message: "Enter the deposit amount" });
    if (!data.deposit_timing) ctx.addIssue({ code: "custom", path: ["deposit_timing"], message: "Choose when the deposit is collected" });
  }
};

const contractRefine = (job: Partial<z.infer<typeof JobBaseSchema>>, ctx: z.RefinementCtx) => {
  if (job.job_type === "contract") {
    if ("contract_terms" in job && !job.contract_terms) ctx.addIssue({ code: "custom", path: ["contract_terms"], message: "Complete the contract terms." });
    if (job.salary_period === "yearly"
      || (job.salary_min !== undefined && job.salary_min <= 0)
      || (job.salary_min !== undefined && job.salary_max !== undefined && job.salary_max < job.salary_min)) {
      ctx.addIssue({ code: "custom", path: ["salary_min"], message: "Provide a positive monthly or daily salary range." });
    }
  } else if (job.job_type !== undefined && (job.contract_terms || job.salary_period === "daily")) {
    ctx.addIssue({ code: "custom", path: ["contract_terms"], message: "Daily pay and contract terms require a contract job." });
  }
};

export const JobSchema = JobBaseSchema.superRefine(walkinRefine).superRefine((job, ctx) => {
  if (job.job_type === "contract" && !job.contract_terms) {
    ctx.addIssue({ code: "custom", path: ["contract_terms"], message: "Complete the contract terms." });
  }
  contractRefine(job, ctx);
});
export type JobInput = z.infer<typeof JobSchema>;

// Partial schema for PUT/PATCH /jobs/:id. Only the provided fields are validated,
// and walk-in / contract cross-field rules still fire when relevant fields are present.
export const JobUpdateSchema = JobBaseSchema.partial().superRefine(walkinRefine).superRefine(contractRefine);
export type JobUpdateInput = z.infer<typeof JobUpdateSchema>;

export const JobSearchSchema = z.object({
  q: z.string().optional(),
  location: z.string().optional(),
  salary_min: z.coerce.number().finite().nonnegative().optional(),
  salary_max: z.coerce.number().finite().nonnegative().optional(),
  experience: z.coerce.number().optional(),
  joining_urgency: z.enum(JOINING_URGENCIES).optional(),
  job_type: z.enum(JOB_TYPES).optional(),
  sector: z.string().optional(),    // sector slug
  category: z.string().optional(),  // category slug
  // Near Me
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radius_km: z.coerce.number().min(1).max(200).default(25),
  sort: z.enum(["recent", "salary_desc", "salary_asc", "nearest"]).default("recent"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
}).refine(({ salary_min, salary_max }) => salary_min == null || salary_max == null || salary_min <= salary_max, {
  message: "Maximum salary must be at least the minimum salary.",
  path: ["salary_max"],
});

// -------- Applications --------
export const ApplicationActionSchema = z.object({
  application_id: z.number().int(),
});
export const ScheduleInterviewSchema = z.object({
  candidate_id: z.number().int().optional(), // accepted from older clients; server derives it from the application
  application_id: z.number().int().positive().safe(),
  date: z.string().refine((value) => Number.isFinite(Date.parse(value)), "Invalid interview date"),
  mode: z.enum(["online", "offline", "phone"]),
  location: z.string().max(500).optional(),
  link: optionalUrl.refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch { return false; }
  }, "Use an HTTPS meeting link"),
  documents_to_bring: z.array(z.string().trim().min(1).max(120)).max(15).default([]),
  instructions: z.string().trim().max(2000).optional(),
  share_contact: z.boolean().default(false),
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
export const PaymentGatewaySchema = z.enum(["razorpay", "qr_code"]).default("razorpay");

export const CreateOrderSchema = z.object({
  plan_id: z.number().int().optional(),
  payment_type: z.enum(PAYMENT_TYPES),
  meta: z.record(z.any()).optional(),
  gateway: PaymentGatewaySchema.optional(),
});

export const VerifyPaymentSchema = z.object({
  razorpay_order_id: z.string(),
  razorpay_payment_id: z.string(),
  razorpay_signature: z.string(),
  payment_id: z.number().int(),
});

// Proof of a UPI payment: EITHER the UTR/transaction reference OR a screenshot
// is enough — an admin can match either against the bank statement. Requiring
// both made people abandon the step over a number they'd have to dig out of
// their bank app when they already had the screenshot in hand.
//
// The screenshot arrives as multipart, not JSON, so "at least one of" can't be
// expressed here; the route enforces it (see qr_proof_required).
export const QrSubmitSchema = z.object({
  payment_id: z.coerce.number().int(),
  utr: z.string().trim().min(6).max(50).optional().or(z.literal("")),
  paid_at: z.string().optional(),
});

export const QrRejectSchema = z.object({
  rejection_reason: z.string().trim().min(1).max(500),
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
  // Password the partner sets for the candidate so they can log in afterwards.
  password: z.string().min(6),
  // Proof the candidate's mobile (WhatsApp OTP) or email was verified before the
  // partner could register them. At least one is required server-side.
  signup_token: z.string().optional(),
  email_token: z.string().optional(),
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

