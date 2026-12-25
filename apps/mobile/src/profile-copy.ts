import { useCandidateCopy } from "./candidate-copy";

const en = {
  dictation: "Use keyboard voice typing", dictationHint: "Choose Hindi or English on your keyboard and tap its microphone. Speak into any text field, then check and edit the words before saving. If the microphone is unavailable, type your answer.",
  edit: "Edit profile", name: "Full name", location: "Current city", summary: "Professional summary",
  education: "Highest qualification", years: "Years of experience", skills: "Skills (comma-separated)",
  jobs: "Preferred job titles (comma-separated)", save: "Save changes", saved: "Profile saved", invalid: "Check your name, experience, and job preferences.",
  profileScore: (score: string) => `Profile strength ${score}%`, resume: "Resume", manageResume: "Manage resume", resumeMissing: "No resume uploaded",
  resumeReady: "Resume uploaded", upload: "Upload PDF", replace: "Replace PDF", view: "Open resume", remove: "Remove resume",
  removeConfirm: "Remove this resume?", pdfLimit: "Choose a PDF up to 10 MB.", resumeError: "Could not open the resume.",
  inboxEmpty: "No notifications yet", markRead: "Mark as read", markAll: "Mark all as read", unread: "Unread",
  interview: "Interview scheduled", interviewDetails: "Interview details", noInterview: "No interviews scheduled yet", recommendations: "Recommended jobs", noRecommendations: "No recommended jobs yet",
  finishProfile: "Add your skills and job preferences to improve recommendations.",
  online: "Online", offline: "In person", phone: "Phone", join: "Join interview", documents: "Documents to bring", instructions: "Instructions", contactUnavailable: "This employer’s number is unavailable.",
  personal: "Personal details", educationStep: "Education", work: "Work experience", preferences: "Job preferences", skillsStep: "Skills",
  dob: "Date of birth (YYYY-MM-DD)", gender: "Gender", male: "Male", female: "Female", other: "Other",
  branch: "Specialization", college: "College or school", course: "Course", institute: "Institution", year: "Completion year (optional)",
  addCourse: "Add a course", addWork: "Add work experience", addLocation: "Add preferred location", removeEntry: "Remove entry",
  fresher: "Fresher", experienced: "Experienced", company: "Company", role: "Job title", started: "Start date (YYYY-MM-DD)", ended: "End date (YYYY-MM-DD)", current: "I work here now",
  salary: "Expected monthly salary (₹)", state: "State", city: "City", next: "Save and continue", finish: "Finish profile", back: "Previous step",
  photo: "Profile photo", uploadPhoto: "Choose photo", removePhoto: "Remove photo", photoLimit: "Choose a JPEG, PNG, or WebP up to 3 MB.",
};

const hi: typeof en = {
  dictation: "कीबोर्ड से बोलकर भरें", dictationHint: "कीबोर्ड पर हिंदी या अंग्रेज़ी चुनें और उसका माइक दबाएँ। किसी भी टेक्स्ट फ़ील्ड में बोलें और सेव करने से पहले शब्दों की जाँच करें। माइक उपलब्ध न हो तो टाइप करें।",
  edit: "प्रोफ़ाइल बदलें", name: "पूरा नाम", location: "मौजूदा शहर", summary: "पेशेवर परिचय",
  education: "सबसे ऊँची शैक्षणिक योग्यता", years: "कितने साल का अनुभव है", skills: "कौशल (कॉमा से अलग करें)",
  jobs: "पसंदीदा पद (कॉमा से अलग करें)", save: "बदलाव सेव करें", saved: "प्रोफ़ाइल सेव हो गई", invalid: "अपना नाम, अनुभव और नौकरी की पसंद जाँचें।",
  profileScore: (score) => `प्रोफ़ाइल स्कोर ${score}%`, resume: "रिज़्यूमे", manageResume: "रिज़्यूमे प्रबंधित करें", resumeMissing: "कोई रिज़्यूमे अपलोड नहीं है",
  resumeReady: "रिज़्यूमे अपलोड है", upload: "PDF अपलोड करें", replace: "PDF बदलें", view: "रिज़्यूमे खोलें", remove: "रिज़्यूमे हटाएँ",
  removeConfirm: "यह रिज़्यूमे हटाएँ?", pdfLimit: "10 MB तक की PDF चुनें।", resumeError: "रिज़्यूमे नहीं खुला।",
  inboxEmpty: "अभी कोई सूचना नहीं है", markRead: "पढ़ा हुआ चिह्नित करें", markAll: "सभी को पढ़ा हुआ चिह्नित करें", unread: "अपठित",
  interview: "इंटरव्यू तय हुआ", interviewDetails: "इंटरव्यू की जानकारी", noInterview: "अभी कोई इंटरव्यू तय नहीं है", recommendations: "सुझाई गई नौकरियाँ", noRecommendations: "अभी कोई सुझाव नहीं है",
  finishProfile: "बेहतर सुझावों के लिए अपने कौशल और पसंदीदा पद जोड़ें।",
  online: "ऑनलाइन", offline: "आमने-सामने", phone: "फ़ोन", join: "इंटरव्यू में शामिल हों", documents: "लाने वाले दस्तावेज़", instructions: "निर्देश", contactUnavailable: "इस नियोक्ता का नंबर उपलब्ध नहीं है।",
  personal: "व्यक्तिगत जानकारी", educationStep: "शिक्षा", work: "काम का अनुभव", preferences: "नौकरी की पसंद", skillsStep: "कौशल",
  dob: "जन्मतिथि (YYYY-MM-DD)", gender: "लिंग", male: "पुरुष", female: "महिला", other: "अन्य",
  branch: "विशेषज्ञता", college: "कॉलेज या स्कूल", course: "कोर्स", institute: "संस्थान", year: "पूरा होने का साल (वैकल्पिक)",
  addCourse: "कोर्स जोड़ें", addWork: "काम का अनुभव जोड़ें", addLocation: "पसंदीदा स्थान जोड़ें", removeEntry: "यह जानकारी हटाएँ",
  fresher: "बिना अनुभव", experienced: "अनुभवी", company: "कंपनी", role: "पद", started: "शुरू करने की तारीख (YYYY-MM-DD)", ended: "छोड़ने की तारीख (YYYY-MM-DD)", current: "मैं अभी यहाँ काम करता हूँ",
  salary: "अपेक्षित मासिक वेतन (₹)", state: "राज्य", city: "शहर", next: "सेव करके आगे बढ़ें", finish: "प्रोफ़ाइल पूरी करें", back: "पिछला चरण",
  photo: "प्रोफ़ाइल फ़ोटो", uploadPhoto: "फ़ोटो चुनें", removePhoto: "फ़ोटो हटाएँ", photoLimit: "3 MB तक की JPEG, PNG या WebP चुनें।",
};

export function useProfileCopy() {
  const locale = useCandidateCopy();
  return { ...locale, profile: locale.language === "hi" ? hi : en };
}
