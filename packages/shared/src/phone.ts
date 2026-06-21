// Indian mobile number normalization. The platform is India-only, so every
// user-facing mobile is a 10-digit number beginning 6–9. We accept the common
// ways people type it — with or without a +91/91/0 prefix and with spaces or
// dashes — and normalize to E.164 (+91XXXXXXXXXX) so storage and lookups are
// consistent. Returns null when the input isn't a valid Indian mobile.

/** A bare 10-digit Indian mobile (starts 6–9). */
export const INDIAN_MOBILE_10 = /^[6-9]\d{9}$/;
/** E.164 form of an Indian mobile. */
export const INDIAN_MOBILE_E164 = /^\+91[6-9]\d{9}$/;

export function normalizeIndianMobile(input: string | null | undefined): string | null {
  if (input == null) return null;
  const digits = String(input).replace(/\D/g, "");

  let local: string | null = null;
  if (digits.length === 10) local = digits;                                  // 9876543210
  else if (digits.length === 11 && digits.startsWith("0")) local = digits.slice(1);  // 09876543210
  else if (digits.length === 12 && digits.startsWith("91")) local = digits.slice(2); // 919876543210

  if (!local || !INDIAN_MOBILE_10.test(local)) return null;
  return `+91${local}`;
}

/** True when the input is (or normalizes to) a valid Indian mobile. */
export function isValidIndianMobile(input: string | null | undefined): boolean {
  return normalizeIndianMobile(input) !== null;
}
