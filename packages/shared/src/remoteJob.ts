import { z } from "zod";

const region = ["India-wide", "Uttar Pradesh only", "Near the listed city"] as const;
const schedule = ["Fixed shift", "Flexible hours"] as const;
const provider = ["Candidate provides equipment", "Company provides equipment"] as const;
const training = ["No training", "Free training", "Paid training"] as const;
const visits = ["No office visits", "Office visits required"] as const;
const response = z.string().trim().min(1).max(240);

export const RemoteJobSchema = z.object({
  region: z.enum(region), schedule: z.enum(schedule),
  equipment: response, provider: z.enum(provider), tracking: response,
  training: z.enum(training), training_days: z.number().int().positive().optional(),
  visits: z.enum(visits), visit_frequency: response.optional(),
}).strict().superRefine((details, ctx) => {
  if (details.training !== "No training" && !details.training_days)
    ctx.addIssue({ code: "custom", path: ["training_days"], message: "Enter the number of training days." });
  if (details.visits === "Office visits required" && !details.visit_frequency)
    ctx.addIssue({ code: "custom", path: ["visit_frequency"], message: "Describe how often office visits are required." });
});
export type RemoteJob = z.infer<typeof RemoteJobSchema>;
export type RemoteField = { key: keyof RemoteJob; label: string; options?: readonly string[] };
const remoteValueHi: Record<string, string> = {
  "India-wide": "पूरे भारत में",
  "Uttar Pradesh only": "केवल उत्तर प्रदेश",
  "Near the listed city": "दर्ज शहर के पास",
  "Fixed shift": "निश्चित शिफ्ट",
  "Flexible hours": "लचीले घंटे",
  "Candidate provides equipment": "उम्मीदवार उपकरण उपलब्ध कराएगा",
  "Company provides equipment": "कंपनी उपकरण उपलब्ध कराएगी",
  "No training": "कोई ट्रेनिंग नहीं",
  "Free training": "निःशुल्क ट्रेनिंग",
  "Paid training": "पेड ट्रेनिंग",
  "No office visits": "ऑफिस आना आवश्यक नहीं",
  "Office visits required": "ऑफिस विज़िट आवश्यक",
};
export function remoteValueLabel(value: string | number, hindi = false): string {
  const text = String(value);
  return hindi ? (remoteValueHi[text] ?? text) : text;
}
export function remoteFields(details: Partial<RemoteJob>, hindi = false): RemoteField[] {
  const fields: RemoteField[] = [
    { key: "region", label: hindi ? "कार्य स्थान क्षेत्र" : "Eligible work location", options: region },
    { key: "schedule", label: hindi ? "रिमोट समय-सारणी" : "Remote schedule", options: schedule },
    { key: "equipment", label: hindi ? "आवश्यक उपकरण और इंटरनेट स्पीड" : "Required devices and internet speed" },
    { key: "provider", label: hindi ? "उपकरण उपलब्धता" : "Equipment provider", options: provider },
    { key: "tracking", label: hindi ? "काम की निगरानी" : "How work is tracked" },
    { key: "training", label: hindi ? "ट्रेनिंग व्यवस्था" : "Training arrangements", options: training },
  ];
  if (details.training && details.training !== "No training") fields.push({ key: "training_days", label: hindi ? "ट्रेनिंग अवधि (दिन)" : "Training duration in days" });
  fields.push({ key: "visits", label: hindi ? "ऑफिस उपस्थिति" : "Office attendance", options: visits });
  if (details.visits === "Office visits required") fields.push({ key: "visit_frequency", label: hindi ? "ऑफिस विज़िट आवृत्ति" : "Office visit frequency" });
  return fields;
}
