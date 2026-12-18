import { useQuery } from "@tanstack/react-query";
import { RecruitmentFeatures } from "@workisto/shared";
import { AccountPage, AccountPanel } from "../../src/account-ui";
import { useCandidateCopy } from "../../src/candidate-copy";
import { applicationsQuery } from "../../src/candidate-data";
import { CandidateList } from "../../src/candidate-list";
import { useSession } from "../../src/session";

export default function ApplicationsScreen() {
  const { state } = useSession();
  if (state.status !== "candidate") return <AccountPage><AccountPanel /></AccountPage>;
  return <Applications key={state.account.id} accountId={state.account.id} />;
}

function Applications({ accountId }: { accountId: number }) {
  const { candidateRequest } = useSession();
  const { copy, locale, language } = useCandidateCopy();
  const items = useQuery(applicationsQuery(accountId, candidateRequest));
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
  return <CandidateList rows={rows} empty={copy.emptyApplications} pending={items.isPending} error={items.error} refreshing={items.isRefetching} refresh={() => void items.refetch()} />;
}
