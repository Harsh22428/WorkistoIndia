import { useQuery } from "@tanstack/react-query";
import { RecruitmentFeatures } from "@workisto/shared";
import { useRouter } from "expo-router";
import { z } from "zod";
import { AccountPage, AccountPanel } from "../../src/account-ui";
import { useCandidateCopy } from "../../src/candidate-copy";
import { applicationsQuery } from "../../src/candidate-data";
import { CandidateList } from "../../src/candidate-list";
import { useSession } from "../../src/session";
import { Action, Notice } from "../../src/ui";

const similarJobs = z.object({ jobs: z.array(z.object({ id: z.number().int(), job_title: z.string(), location: z.string().nullable() })) });

export default function ApplicationsScreen() {
  const { state } = useSession();
  if (state.status !== "candidate") return <AccountPage><AccountPanel /></AccountPage>;
  return <Applications key={state.account.id} accountId={state.account.id} />;
}

function Applications({ accountId }: { accountId: number }) {
  const { candidateRequest } = useSession();
  const { copy, locale, language } = useCandidateCopy();
  const router = useRouter();
  const items = useQuery(applicationsQuery(accountId, candidateRequest));
  const suggestions = useQuery({
    queryKey: ["candidate", accountId, "waiting-suggestions"],
    enabled: !!items.data?.applications.length,
    queryFn: ({ signal }) => candidateRequest(accountId, "/api/candidate/waiting-application-suggestions", similarJobs, { signal }),
  });
  const features = useQuery({ queryKey: ["candidate", accountId, "recruitment-features"], queryFn: ({ signal }) => candidateRequest(accountId, "/api/recruitment/features", RecruitmentFeatures, { signal }) });
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "Asia/Kolkata" });
  const rows = items.data?.applications.map((application) => {
    const date = application.applied_date ? Date.parse(application.applied_date) : NaN;
    const { jobs } = application;
    return {
      id: application.id, jobId: jobs ? application.job_id : undefined, title: jobs?.job_title ?? copy.unknownJob,
      status: copy[application.application_status],
      messageLabel: features.data?.chat && application.application_status === "shortlisted" ? (language === "hi" ? "संदेश" : "Messages") : undefined,
      details: [jobs?.employers?.company_name, jobs?.location, Number.isFinite(date) ? dates.format(date) : null].filter(Boolean).join(" · "),
    };
  }) ?? [];
  const jobs = suggestions.data?.jobs ?? [];
  const footer = jobs.length ? (
    <Notice title={language === "hi" ? "जवाब का इंतज़ार है? ऐसी और नौकरियाँ देखें" : "Still waiting? Explore similar jobs"}>
      {jobs.map(job => <Action key={job.id} secondary label={[job.job_title, job.location].filter(Boolean).join(" · ")}
        onPress={() => router.push({ pathname: "/jobs/[id]", params: { id: String(job.id) } })} />)}
    </Notice>
  ) : suggestions.isError ? (
    <Notice title={language === "hi" ? "मिलती-जुलती नौकरियाँ नहीं लोड हुईं" : "Similar jobs could not load"}>
      <Action label={language === "hi" ? "फिर कोशिश करें" : "Retry"} onPress={() => void suggestions.refetch()} />
    </Notice>
  ) : undefined;
  return <CandidateList rows={rows} empty={copy.emptyApplications} pending={items.isPending} error={items.error} refreshing={items.isRefetching}
    refresh={() => { void items.refetch(); if (rows.length) void suggestions.refetch(); }} footer={footer} />;
}
