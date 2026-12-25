import type { RegisterSchema } from "@workisto/shared";
import { z } from "zod";
import { ApiError, requestApi } from "./api";

type Registration = z.output<typeof RegisterSchema>;
type Proof = { signup_token: string } | { email_token: string };
export type SignupVerification = {
  channel: "email" | "mobile";
  destination: string;
  registration: Registration;
  code: string;
  proof?: Proof;
};

const registered = z.object({ user: z.object({ id: z.number().int() }) });
const verifiedMobile = z.object({ signup_token: z.string().min(1) });
const verifiedEmail = z.object({ email_token: z.string().min(1) });

export async function completeSignup(verification: SignupVerification) {
  const { channel, destination, registration, code } = verification;
  if (!/^\d{6}$/.test(code) || destination !== (channel === "email" ? registration.email : registration.mobile)) {
    throw new ApiError("http", 400, undefined, "verification_changed");
  }
  // Verification consumes the OTP. Retain its short-lived proof in memory so
  // retrying a failed registration request does not consume the code twice.
  verification.proof ??= channel === "mobile"
    ? await requestApi("/api/auth/verify-otp", verifiedMobile, { method: "POST", body: { mobile: destination, otp: code } })
    : await requestApi("/api/auth/verify-email-otp", verifiedEmail, { method: "POST", body: { email: destination, otp: code } });
  try {
    return await requestApi("/api/auth/register", registered, { method: "POST", body: { ...registration, ...verification.proof } });
  } catch (error) {
    if (error instanceof ApiError && ["email_token_expired", "signup_token_expired", "email_token_invalid", "signup_token_invalid"].includes(error.code ?? "")) {
      delete verification.proof;
    }
    throw error;
  }
}
