import { z } from "zod";

export const ContractTermsSchema = z.object({
  months: z.number().int().min(1).max(12),
  start_date: z.string().date(),
  extension: z.enum(["yes", "no", "performance"]),
  benefits: z.string().trim().min(1).max(500),
  permanent: z.enum(["yes", "no"]).optional(),
});

export type ContractTerms = z.infer<typeof ContractTermsSchema>;

function formatStartDate(isoDate: string, hindi: boolean): string {
  const parsed = Date.parse(`${isoDate}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return isoDate;
  return new Intl.DateTimeFormat(hindi ? "hi-IN" : "en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(parsed);
}

export function contractFacts(terms: ContractTerms, hindi = false): [string, string][] {
  const yes = hindi ? "हाँ" : "Yes";
  const no = hindi ? "नहीं" : "No";
  return [
    [hindi ? "अवधि" : "Duration", `${terms.months} ${hindi ? "महीने" : terms.months === 1 ? "month" : "months"}`],
    [hindi ? "शुरू होने की तारीख" : "Start date", formatStartDate(terms.start_date, hindi)],
    [hindi ? "अवधि बढ़ सकती है" : "Extension", terms.extension === "performance" ? (hindi ? "काम के आधार पर" : "Based on performance") : terms.extension === "yes" ? yes : no],
    [hindi ? "लाभ" : "Benefits", terms.benefits],
    ...(terms.permanent ? [[hindi ? "स्थायी नौकरी का अवसर" : "Permanent opportunity", terms.permanent === "yes" ? yes : no] as [string, string]] : []),
  ];
}
