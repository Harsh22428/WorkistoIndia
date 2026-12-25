import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { AccountPage, AccountPanel } from "../src/account-ui";
import { CandidateList } from "../src/candidate-list";
import { jobSummary } from "../src/jobs";
import { useProfileCopy } from "../src/profile-copy";
import { useSession } from "../src/session";

const recommendations = z.object({ results: z.array(z.object({ job: jobSummary })) });

export default function RecommendationsScreen() {
  const { state } = useSession();
  if (state.status !== "candidate") return <AccountPage><AccountPanel /></AccountPage>;
  return <Recommendations key={state.account.id} accountId={state.account.id} />;
}

function Recommendations({ accountId }: { accountId: number }) {
  const { candidateRequest } = useSession();
  const { profile } = useProfileCopy();
  const result = useQuery({
    queryKey: ["candidate", accountId, "recommendations"],
    queryFn: ({ signal }) => candidateRequest(accountId, "/api/candidate/recommended-jobs", recommendations, { signal }),
  });
  const rows = result.data?.results.map(({ job }) => ({
    id: job.id, jobId: job.id, title: job.job_title, details: [job.employers?.company_name, job.location].filter(Boolean).join(" · "),
  })) ?? [];
  return <CandidateList rows={rows} empty={profile.noRecommendations} pending={result.isPending} error={result.error} refreshing={result.isRefetching} refresh={() => void result.refetch()} />;
}
