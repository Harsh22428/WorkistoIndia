// Partner KYC completeness — the single source of truth for "has this ARC / BD
// partner finished their paperwork?".
//
// Registration is resumable (0036): a partner can end up with an account and a
// partially-filled (or entirely missing) arc_profiles / bd_profiles row, either
// because signup failed part-way or because they saved a draft and left. The
// answer to "what is still missing" therefore has to be computed from the row
// rather than read off a status column, and it has to be computed the SAME way
// for the partner-facing prompt and the admin review queue — otherwise the two
// disagree about who is waiting on whom.
import type { SupabaseClient } from "@supabase/supabase-js";

type Admin = SupabaseClient;
export type PartnerRole = "registration_partner" | "bd_partner";

/** Table + human label per partner role. */
export function partnerKycTable(role: PartnerRole): "arc_profiles" | "bd_profiles" {
  return role === "registration_partner" ? "arc_profiles" : "bd_profiles";
}

// Required fields per role, in the order the form asks for them, with the
// labels shown to the partner ("Aadhaar card photo is still needed").
const REQUIRED: Record<PartnerRole, { field: string; label: string }[]> = {
  registration_partner: [
    { field: "center_name", label: "Centre name" },
    { field: "address", label: "Centre address" },
    { field: "aadhar_number", label: "Aadhaar number" },
    { field: "aadhar_front_photo", label: "Aadhaar front photo" },
    { field: "aadhar_back_photo", label: "Aadhaar back photo" },
    { field: "pan_number", label: "PAN number" },
    { field: "pan_photo", label: "PAN card photo" },
    { field: "business_reg_photo", label: "Business registration document" },
  ],
  bd_partner: [
    { field: "area_of_operation", label: "Area of operation" },
    { field: "aadhar_number", label: "Aadhaar number" },
    { field: "aadhar_front_photo", label: "Aadhaar front photo" },
    { field: "aadhar_back_photo", label: "Aadhaar back photo" },
    { field: "pan_number", label: "PAN number" },
    { field: "pan_photo", label: "PAN card photo" },
  ],
};

// Aadhaar used to be one image (`aadhar_photo`); 0037 split it into front and
// back. Partners who submitted under the old rules only ever had the single
// scan, and a back image cannot be conjured after the fact — so a legacy row
// counts as satisfying both slots rather than being re-opened as "incomplete"
// and pushed back into the review queue. New submissions never write
// `aadhar_photo`, so they must supply both faces.
const LEGACY_AADHAAR_FIELDS = new Set(["aadhar_front_photo", "aadhar_back_photo"]);
function hasLegacyAadhaarScan(profile: Record<string, any> | null): boolean {
  const legacy = profile?.aadhar_photo;
  return typeof legacy === "string" && legacy.trim() !== "";
}

/** Fields a partner may still fill in after signup. Anything not listed here
 *  (verification_status, verified_by, …) is admin-controlled and is never
 *  writable from the partner endpoints. */
export const PARTNER_WRITABLE: Record<PartnerRole, string[]> = {
  // Note `aadhar_photo` is absent: the legacy single-scan column is historical
  // evidence of what a partner was verified on and is never overwritten from
  // the client. New uploads go to the front/back slots.
  registration_partner: [
    "center_name", "address", "aadhar_number",
    "aadhar_front_photo", "aadhar_back_photo",
    "pan_number", "pan_photo", "business_reg_photo",
    "center_reg_number", "gst_number",
  ],
  bd_partner: [
    "area_of_operation", "aadhar_number",
    "aadhar_front_photo", "aadhar_back_photo",
    "pan_number", "pan_photo", "company_name", "gst_number",
    "bank_account_name", "bank_account_number", "bank_ifsc",
  ],
};

/** Which required fields are still blank on this profile row. A missing row
 *  (signup never got that far) counts as "everything missing". */
export function missingKycFields(role: PartnerRole, profile: Record<string, any> | null): string[] {
  const legacyAadhaar = hasLegacyAadhaarScan(profile);
  return REQUIRED[role]
    .filter(({ field }) => {
      if (legacyAadhaar && LEGACY_AADHAAR_FIELDS.has(field)) return false;
      const v = profile?.[field];
      return v === null || v === undefined || (typeof v === "string" && v.trim() === "");
    })
    .map(({ label }) => label);
}

export type PartnerKycState = {
  complete: boolean;
  missing: string[];
  /** True when the partner has an account but no profile row at all. */
  profile_missing: boolean;
  profile: Record<string, any> | null;
};

/** Load a partner's KYC row and work out what is still outstanding. */
export async function loadPartnerKyc(admin: Admin, userId: number, role: PartnerRole): Promise<PartnerKycState> {
  const { data, error } = await admin
    .from(partnerKycTable(role))
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;

  const missing = missingKycFields(role, data ?? null);
  return {
    complete: missing.length === 0,
    missing,
    profile_missing: !data,
    profile: data ?? null,
  };
}

/** user_ids of every partner of this role whose KYC is actually complete.
 *
 *  The admin queues need completeness for a whole list, but the documents are
 *  base64 blobs — selecting them per row to inspect would ship megabytes to
 *  render one badge. So the same REQUIRED set is pushed down as filters and
 *  only the ids come back.
 *
 *  This replaces an earlier shortcut that read `kyc_submitted_at`. That column
 *  is only stamped by the resume endpoint, so any row written by another path
 *  (a signup on an older API build, an admin repairing data by hand) was
 *  labelled "KYC incomplete" while holding a full set of documents — including
 *  partners an admin had already verified. Completeness is a property of the
 *  documents, so it is derived from the documents.
 */
export async function loadCompletePartnerUserIds(admin: Admin, role: PartnerRole): Promise<Set<number>> {
  let q = admin.from(partnerKycTable(role)).select("user_id");

  for (const { field } of REQUIRED[role]) {
    // Aadhaar is handled below: front+back OR the pre-0037 combined scan.
    if (LEGACY_AADHAAR_FIELDS.has(field)) continue;
    q = q.not(field, "is", null).neq(field, "");
  }
  q = q.or("and(aadhar_front_photo.not.is.null,aadhar_back_photo.not.is.null),aadhar_photo.not.is.null");

  const { data, error } = await q;
  if (error) throw error;
  return new Set((data ?? []).map((r: any) => Number(r.user_id)));
}

/** Photo/document fields are large base64 data-URLs. The partner-facing GET
 *  returns whether each one is present rather than shipping megabytes back to
 *  a form that only needs to know "already uploaded". */
const PHOTO_FIELDS = [
  "aadhar_front_photo", "aadhar_back_photo",
  "aadhar_photo", // legacy single scan
  "pan_photo", "business_reg_photo", "center_photo",
];

/** Strip PII-heavy blobs out of a profile row for the partner's own view,
 *  replacing each photo with a `has_<field>` boolean. */
export function redactKycPhotos(profile: Record<string, any> | null): Record<string, any> | null {
  if (!profile) return null;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(profile)) {
    if (PHOTO_FIELDS.includes(k)) out[`has_${k}`] = Boolean(v);
    else out[k] = v;
  }
  return out;
}
