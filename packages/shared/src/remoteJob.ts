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
export function remoteFields(details: Partial<RemoteJob>): RemoteField[] {
  const fields: RemoteField[] = [
    { key: "region", label: "Eligible work location", options: region },
    { key: "schedule", label: "Remote schedule", options: schedule },
    { key: "equipment", label: "Required devices and internet speed" },
    { key: "provider", label: "Equipment provider", options: provider },
    { key: "tracking", label: "How work is tracked" },
    { key: "training", label: "Training arrangements", options: training },
  ];
  if (details.training && details.training !== "No training") fields.push({ key: "training_days", label: "Training duration in days" });
  fields.push({ key: "visits", label: "Office attendance", options: visits });
  if (details.visits === "Office visits required") fields.push({ key: "visit_frequency", label: "Office visit frequency" });
  return fields;
}
