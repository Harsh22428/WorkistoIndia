import { ApiError } from "./api";
import { errorText, useLocale } from "./locale";

const en = {
  jobs: "Jobs", saved: "Saved", applications: "Applications", profile: "Profile", inbox: "Inbox",
  signIn: "Sign in", signOut: "Sign out", identifier: "Email or mobile number", password: "Password",
  signInHint: "Use your existing Jobodaya account, including one set up by an ARC.",
  invalidLogin: "Enter your email or mobile number and password.",
  invalidCredentials: "We couldn’t sign you in with those details.",
  candidateOnly: "Use a Jobodaya candidate account to sign in here.",
  suspended: "This account is suspended. Contact Jobodaya support.",
  sessionRequired: "Your session expired. Sign in to continue.",
  checkingAccount: "Checking your account…", accountError: "Could not check your account",
  loading: "Loading…", failed: "Could not load this information", emptySaved: "No saved jobs yet",
  emptyApplications: "No applications yet", browse: "Browse jobs", unknownJob: "Job details unavailable",
  save: "Save job", unsave: "Remove saved job", apply: "Apply", appliedLabel: "Application submitted",
  applyConfirm: "Submit your application?", applyDisclosure: "The employer can review your profile and may unlock your contact details and resume.",
  applyScreeningDisclosure: "The employer can also review your screening answers.",
  cancel: "Cancel", confirmApply: "Submit application", full: "This job has reached its application limit.",
  notActive: "This job is no longer accepting applications.",
  uncertain: "We couldn’t confirm the submission. Check Applications before trying again.",
  screening: "Screening questions", required: "required", optional: "optional",
  screeningChanged: "The screening questions changed. Review them before applying.",
  screeningRequired: "Answer all required questions to continue.", screeningInvalid: "Check your answers and try again.",
  applied: "Applied", viewed: "Viewed", shortlisted: "Shortlisted", rejected: "Rejected", hired: "Hired",
};

const hi: typeof en = {
  jobs: "नौकरियाँ", saved: "सेव की गई", applications: "आवेदन", profile: "प्रोफ़ाइल", inbox: "सूचनाएँ",
  signIn: "साइन इन करें", signOut: "साइन आउट करें", identifier: "ईमेल या मोबाइल नंबर", password: "पासवर्ड",
  signInHint: "अपने मौजूदा Jobodaya खाते का इस्तेमाल करें। ARC से बनाया गया खाता भी चलेगा।",
  invalidLogin: "अपना ईमेल या मोबाइल नंबर और पासवर्ड भरें।",
  invalidCredentials: "इन जानकारी से साइन इन नहीं हो पाया।",
  candidateOnly: "यहाँ साइन इन करने के लिए Jobodaya उम्मीदवार खाते का इस्तेमाल करें।",
  suspended: "यह खाता निलंबित है। Jobodaya सहायता से संपर्क करें।",
  sessionRequired: "आपका सत्र समाप्त हो गया है। जारी रखने के लिए साइन इन करें।",
  checkingAccount: "आपका खाता जाँचा जा रहा है…", accountError: "आपका खाता जाँचा नहीं जा सका",
  loading: "लोड हो रहा है…", failed: "यह जानकारी लोड नहीं हुई", emptySaved: "अभी कोई नौकरी सेव नहीं है",
  emptyApplications: "अभी कोई आवेदन नहीं है", browse: "नौकरियाँ देखें", unknownJob: "नौकरी की जानकारी उपलब्ध नहीं है",
  save: "नौकरी सेव करें", unsave: "सेव की गई नौकरी हटाएँ", apply: "आवेदन करें", appliedLabel: "आवेदन भेज दिया गया",
  applyConfirm: "आवेदन भेजें?", applyDisclosure: "नियोक्ता आपकी प्रोफ़ाइल देख सकते हैं और आपकी संपर्क जानकारी और रिज़्यूमे तक पहुँच पा सकते हैं।",
  applyScreeningDisclosure: "नियोक्ता आवेदन के सवालों के आपके जवाब भी देख सकते हैं।",
  cancel: "रद्द करें", confirmApply: "आवेदन भेजें", full: "इस नौकरी के लिए आवेदन सीमा पूरी हो गई है।",
  notActive: "इस नौकरी के लिए अब आवेदन नहीं लिए जा रहे हैं।",
  uncertain: "हम आवेदन की पुष्टि नहीं कर पाए। फिर कोशिश करने से पहले अपने आवेदन देखें।",
  screening: "आवेदन के सवाल", required: "ज़रूरी", optional: "वैकल्पिक",
  screeningChanged: "सवाल बदल गए हैं। आवेदन भेजने से पहले उन्हें फिर देखें।",
  screeningRequired: "जारी रखने के लिए सभी ज़रूरी सवालों के जवाब दें।", screeningInvalid: "अपने जवाब जाँचकर फिर कोशिश करें।",
  applied: "आवेदन किया गया", viewed: "देखा गया", shortlisted: "चुने गए", rejected: "अस्वीकृत", hired: "नियुक्त",
};

export function useCandidateCopy() {
  const locale = useLocale();
  const copy = locale.language === "hi" ? hi : en;
  function problem(error: unknown) {
    if (error instanceof ApiError) {
      switch (error.code) {
        case "invalid_credentials": return copy.invalidCredentials;
        case "candidate_only": return copy.candidateOnly;
        case "account_suspended": return copy.suspended;
        case "applications_full": return copy.full;
        case "job_not_active": return copy.notActive;
        case "apply_unconfirmed": return copy.uncertain;
        case "screening_changed": return copy.screeningChanged;
        case "screening_required": return copy.screeningRequired;
        case "screening_invalid": return copy.screeningInvalid;
        case "session_required": return copy.sessionRequired;
      }
      if (error.status === 401) return copy.sessionRequired;
    }
    return errorText(error, locale.text);
  }
  return { ...locale, copy, problem };
}
