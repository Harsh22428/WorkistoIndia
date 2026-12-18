import { useLocale } from "./locale";

const en = {
  title: "Report this job", description: "Tell us why this listing needs a review.",
  details: "Details (optional)", submit: "Send report", sent: "Report received", reference: "Reference number",
  options: { fee_request: "Asked for money", false_listing: "Misleading listing", unsafe_contact: "Unsafe contact", discrimination: "Discrimination", other: "Other" },
};

const hi: typeof en = {
  title: "इस नौकरी की शिकायत करें", description: "बताएँ कि इस नौकरी की जाँच क्यों होनी चाहिए।",
  details: "जानकारी (वैकल्पिक)", submit: "शिकायत भेजें", sent: "शिकायत मिल गई", reference: "संदर्भ संख्या",
  options: { fee_request: "पैसे माँगे गए", false_listing: "भ्रामक जानकारी", unsafe_contact: "असुरक्षित संपर्क", discrimination: "भेदभाव", other: "अन्य" },
};

export function useReportCopy() { return useLocale().language === "hi" ? hi : en; }
