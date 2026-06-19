// Lazy Resend client — instantiated on first use, like the Firebase/Supabase
// helpers. Returns `false` when RESEND_API_KEY is unset so callers can degrade
// gracefully (e.g. log the OTP to the console in dev) instead of crashing.

let _resend: any = null;

export async function resendClient(): Promise<any | false> {
  if (_resend !== null) return _resend;
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    _resend = false;
    return _resend;
  }
  const { Resend } = await import("resend");
  _resend = new Resend(key);
  return _resend;
}

// Sender identity. Until the workistoindia.com domain is verified in Resend,
// use Resend's shared "onboarding@resend.dev" (can only deliver to the Resend
// account owner's email). Switch RESEND_FROM to a verified domain for prod.
export function resendFrom(): string {
  return process.env.RESEND_FROM ?? "WorkistoIndia <onboarding@resend.dev>";
}
