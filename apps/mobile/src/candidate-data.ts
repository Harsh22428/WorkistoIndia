import { APPLICATION_STATUSES } from "@workisto/shared";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { jobSummary } from "./jobs";
import type { useSession } from "./session";

type Session = ReturnType<typeof useSession>;
export const ok = z.object({ ok: z.literal(true) });
const applicationFields = z.object({
  id: z.number().int(),
  job_id: z.number().int(),
  applied_date: z.string().nullish(),
  application_status: z.enum(APPLICATION_STATUSES),
});
const applications = z.object({ applications: z.array(applicationFields.extend({
  jobs: z.object({ job_title: z.string(), location: z.string().nullish(), employers: z.object({ company_name: z.string().nullish() }).nullish() }).nullish(),
})) });
const saved = z.object({ saved: z.array(z.object({ job_id: z.number().int(), jobs: jobSummary.nullish() })) });

export const applyResponse = z.object({ application: applicationFields });

export function applicationsQuery(accountId: number, request: Session["candidateRequest"]) {
  return queryOptions({
    queryKey: ["candidate", accountId, "applications"] as const,
    queryFn: ({ signal }) => request(accountId, "/api/candidate/applications", applications, { signal }),
  });
}

export function savedQuery(accountId: number, request: Session["candidateRequest"]) {
  return queryOptions({
    queryKey: ["candidate", accountId, "saved"] as const,
    queryFn: ({ signal }) => request(accountId, "/api/candidate/saved-jobs", saved, { signal }),
  });
}
