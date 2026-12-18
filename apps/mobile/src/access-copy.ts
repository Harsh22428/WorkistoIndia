import { ApiError } from "./api";
import { useCandidateCopy } from "./candidate-copy";

const en = {
  create: "Create an account", reset: "Reset password", name: "Full name", email: "Email address", mobile: "Indian mobile number",
  referral: "ARC referral code (optional)", whatsapp: "Send WhatsApp code", emailCode: "Send email code", otp: "Six-digit code",
  change: "Change details", resend: "Resend code", finish: "Verify and create account", savePassword: "Set new password",
  consent: "I accept the terms and privacy policy", terms: "Terms", privacy: "Privacy policy", invalid: "Check the details and try again.",
  wrongCode: "This code is invalid or expired. Check it or request a new code.",
  codeLimit: "Too many attempts. Wait before requesting another code.", duplicate: "An account already uses these details. Sign in or reset your password.",
  created: "Your account is ready. Sign in to continue.", resetDone: "Password changed. Sign in with your new password.",
  deleteAccount: "Delete account",
  welcome: "Welcome back.", referralPrompt: "Have an ARC referral code?",
  createDescription: "Find the right job, faster. Create your free candidate account.",
  resetDescription: "Enter your account email. We will send a code to help you set a new password.",
  detailsStep: "Your details", verificationStep: "Verification", verifyTitle: "Check your code.",
  codeFor: (destination: string) => `Enter the six-digit code sent to ${destination}.`,
  confirmPassword: "Confirm password", passwordHint: "Use at least 6 characters.",
  passwordsMismatch: "Your passwords do not match.", showPassword: "Show password", hidePassword: "Hide password",
  resendIn: (seconds: number) => `Resend in ${seconds}s`,
  useEmail: "Use email instead", useWhatsapp: "Use WhatsApp instead", alreadyAccount: "Already have an account?",
  deliveryFailed: "We could not deliver the code. Check your details or try the other delivery option.",
  detailsChanged: "Your details changed. Request a new verification code.",
  codeVerified: "Code verified. You can retry creating your account.",
};

const hi: typeof en = {
  create: "खाता बनाएँ", reset: "पासवर्ड रीसेट करें", name: "पूरा नाम", email: "ईमेल पता", mobile: "भारतीय मोबाइल नंबर",
  referral: "ARC रेफ़रल कोड (वैकल्पिक)", whatsapp: "WhatsApp कोड भेजें", emailCode: "ईमेल कोड भेजें", otp: "छह अंकों का कोड",
  change: "जानकारी बदलें", resend: "कोड फिर भेजें", finish: "सत्यापित करके खाता बनाएँ", savePassword: "नया पासवर्ड सेट करें",
  consent: "मैं शर्तें और गोपनीयता नीति स्वीकार करता हूँ", terms: "शर्तें", privacy: "गोपनीयता नीति", invalid: "जानकारी जाँचकर फिर कोशिश करें।",
  wrongCode: "कोड गलत है या उसकी अवधि खत्म हो गई। कोड जाँचें या नया कोड माँगें।",
  codeLimit: "बहुत ज़्यादा कोशिशें हुईं। नया कोड माँगने से पहले थोड़ी देर रुकें।", duplicate: "इन जानकारी से खाता पहले से है। साइन इन करें या पासवर्ड रीसेट करें।",
  created: "आपका खाता बन गया। आगे बढ़ने के लिए साइन इन करें।", resetDone: "पासवर्ड बदल गया। नए पासवर्ड से साइन इन करें।",
  deleteAccount: "खाता हटाएँ",
  welcome: "फिर से स्वागत है।", referralPrompt: "ARC रेफ़रल कोड है?",
  createDescription: "सही नौकरी जल्दी पाएँ। अपना निःशुल्क उम्मीदवार खाता बनाएँ।",
  resetDescription: "अपने खाते का ईमेल डालें। नया पासवर्ड बनाने के लिए हम एक कोड भेजेंगे।",
  detailsStep: "आपकी जानकारी", verificationStep: "सत्यापन", verifyTitle: "अपना कोड जाँचें।",
  codeFor: (destination) => `${destination} पर भेजा गया छह अंकों का कोड डालें।`,
  confirmPassword: "पासवर्ड दोबारा डालें", passwordHint: "कम से कम 6 अक्षर रखें।",
  passwordsMismatch: "दोनों पासवर्ड एक जैसे नहीं हैं।", showPassword: "पासवर्ड दिखाएँ", hidePassword: "पासवर्ड छिपाएँ",
  resendIn: (seconds) => `${seconds} सेकंड में फिर भेजें`,
  useEmail: "इसके बजाय ईमेल इस्तेमाल करें", useWhatsapp: "इसके बजाय WhatsApp इस्तेमाल करें", alreadyAccount: "खाता पहले से है?",
  deliveryFailed: "कोड नहीं भेजा जा सका। जानकारी जाँचें या दूसरा विकल्प चुनें।",
  detailsChanged: "आपकी जानकारी बदली है। नया सत्यापन कोड माँगें।",
  codeVerified: "कोड सत्यापित है। खाता बनाने की फिर कोशिश कर सकते हैं।",
};

export function useAccessCopy() {
  const locale = useCandidateCopy();
  const access = locale.language === "hi" ? hi : en;
  function accessProblem(error: unknown) {
    if (error instanceof ApiError) {
      if (["otp_invalid", "otp_not_found", "otp_expired", "email_token_expired", "signup_token_expired"].includes(error.code ?? "")) return access.wrongCode;
      if (error.status === 429) return access.codeLimit;
      if (error.code === "email_already_registered" || error.code === "mobile_already_registered") return access.duplicate;
      if (error.code === "otp_delivery_failed") return access.deliveryFailed;
      if (error.code === "verification_changed") return access.detailsChanged;
    }
    return locale.problem(error);
  }
  return { ...locale, access, accessProblem };
}
