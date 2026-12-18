import { createContext, useContext, useState, type PropsWithChildren } from "react";
import { ApiError } from "./api";

const en = {
  jobs: "Find jobs",
  details: "Job details",
  role: "Job title",
  rolePlaceholder: "e.g. Delivery executive",
  city: "City or area",
  cityPlaceholder: "e.g. Jaipur",
  jobType: "Job type",
  search: "Search jobs",
  clear: "Clear filters",
  all: "All",
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  internship: "Internship",
  walk_in: "Walk-in",
  verified: "Verified employer",
  salaryUnknown: "Salary not disclosed",
  monthly: "per month",
  yearly: "per year",
  results: (count: string) => `${count} jobs found`,
  loading: "Loading jobs…",
  empty: "No jobs found",
  emptyHint: "Try another job title, city, or job type.",
  noListings: "New listings will appear here when employers post them.",
  more: "Load more jobs",
  retry: "Try again",
  backToJobs: "Back to jobs",
  loadError: "Could not load jobs",
  detailError: "Could not load this job",
  unavailable: "This job is unavailable",
  unavailableHint: "It may have closed or been removed. Browse other jobs to keep looking.",
  configuration: "The jobs service is unavailable. Check the app’s API configuration.",
  network: "Check your connection and try again.",
  timeout: "The request timed out. Try again in a moment.",
  throttled: "Too many requests. Wait a moment before trying again.",
  serviceError: "The jobs service could not complete the request. Try again shortly.",
  stale: "Could not refresh. Showing the last loaded jobs.",
  about: "About this job",
  skills: "Skills",
  experience: "Experience",
  fresher: "Freshers welcome",
  both: "Freshers and experienced candidates",
  years: (count: string) => `${count} years of experience`,
  shift: "Shift",
  walkIn: "Walk-in interview",
  openMap: "Open directions",
  call: "Call recruiter",
  actionFailed: "Could not open this action on your device.",
  language: "Switch language to Hindi",
};

const hi: typeof en = {
  jobs: "नौकरियाँ खोजें",
  details: "नौकरी की जानकारी",
  role: "पद का नाम",
  rolePlaceholder: "जैसे डिलीवरी एग्जीक्यूटिव",
  city: "शहर या इलाका",
  cityPlaceholder: "जैसे जयपुर",
  jobType: "नौकरी का प्रकार",
  search: "नौकरी खोजें",
  clear: "फ़िल्टर हटाएँ",
  all: "सभी",
  full_time: "पूर्णकालिक",
  part_time: "अंशकालिक",
  contract: "अनुबंध",
  internship: "इंटर्नशिप",
  walk_in: "वॉक-इन",
  verified: "सत्यापित नियोक्ता",
  salaryUnknown: "वेतन की जानकारी उपलब्ध नहीं है",
  monthly: "प्रति माह",
  yearly: "प्रति वर्ष",
  results: (count) => `${count} नौकरियाँ मिलीं`,
  loading: "नौकरियाँ लोड हो रही हैं…",
  empty: "कोई नौकरी नहीं मिली",
  emptyHint: "दूसरा पद, शहर या नौकरी का प्रकार चुनें।",
  noListings: "नियोक्ता नई नौकरी पोस्ट करेंगे तो वह यहाँ दिखेगी।",
  more: "और नौकरियाँ देखें",
  retry: "फिर कोशिश करें",
  backToJobs: "नौकरियों पर वापस जाएँ",
  loadError: "नौकरियाँ लोड नहीं हुईं",
  detailError: "यह नौकरी लोड नहीं हुई",
  unavailable: "यह नौकरी उपलब्ध नहीं है",
  unavailableHint: "यह नौकरी बंद हो गई है या हटा दी गई है। दूसरी नौकरियाँ देखें।",
  configuration: "नौकरी सेवा उपलब्ध नहीं है। ऐप की कनेक्शन सेटिंग जाँचें।",
  network: "अपना इंटरनेट कनेक्शन जाँचकर फिर कोशिश करें।",
  timeout: "अनुरोध में ज़्यादा समय लगा। थोड़ी देर बाद फिर कोशिश करें।",
  throttled: "बहुत ज़्यादा अनुरोध भेजे गए हैं। थोड़ी देर बाद फिर कोशिश करें।",
  serviceError: "नौकरी सेवा अनुरोध पूरा नहीं कर पाई। थोड़ी देर बाद फिर कोशिश करें।",
  stale: "नई जानकारी लोड नहीं हुई। पिछली नौकरियाँ दिख रही हैं।",
  about: "नौकरी के बारे में",
  skills: "कौशल",
  experience: "अनुभव",
  fresher: "नए उम्मीदवार आवेदन कर सकते हैं",
  both: "नए और अनुभवी उम्मीदवार",
  years: (count) => `${count} साल का अनुभव`,
  shift: "काम का समय",
  walkIn: "वॉक-इन इंटरव्यू",
  openMap: "रास्ता देखें",
  call: "नियोक्ता को कॉल करें",
  actionFailed: "यह कार्रवाई आपके डिवाइस पर नहीं खुल पाई।",
  language: "भाषा अंग्रेज़ी में बदलें",
};

type Language = "en" | "hi";
const LocaleContext = createContext({ language: "en" as Language, toggleLanguage: () => {} });

export function LocaleProvider({ children }: PropsWithChildren) {
  const [language, setLanguage] = useState<Language>(() =>
    Intl.DateTimeFormat().resolvedOptions().locale.startsWith("hi") ? "hi" : "en",
  );
  return (
    <LocaleContext.Provider value={{ language, toggleLanguage: () => setLanguage((value) => value === "hi" ? "en" : "hi") }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const { language, toggleLanguage } = useContext(LocaleContext);
  return { language, toggleLanguage, locale: language === "hi" ? "hi-IN" : "en-IN", text: language === "hi" ? hi : en } as const;
}

export function errorText(error: unknown, text: typeof en) {
  if (error instanceof ApiError) {
    if (error.status === 429) return text.throttled;
    if (error.kind === "configuration" || error.kind === "network" || error.kind === "timeout") return text[error.kind];
  }
  return text.serviceError;
}
