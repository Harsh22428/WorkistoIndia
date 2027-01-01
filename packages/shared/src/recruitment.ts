import { z } from "zod";

const id = z.number().int().positive().safe();

export const RecruitmentFeatures = z.object({ chat: z.boolean(), internship_invites: z.boolean() });
export const RecruitmentThread = z.object({
  messages: z.array(z.object({ id, mine: z.boolean(), body: z.string(), created_at: z.string(), read_at: z.string().nullable() })),
  next_before: id.nullable(), can_send: z.boolean(), blocked_by_me: z.boolean(),
});
export const RECRUITMENT_REPORT_REASONS = ["harassment", "fraud", "other"] as const;
export type RecruitmentReportReason = typeof RECRUITMENT_REPORT_REASONS[number];
