import { useQuery } from "@tanstack/react-query";
import { AccountPage, AccountPanel } from "../../src/account-ui";
import { useCandidateCopy } from "../../src/candidate-copy";
import { savedQuery } from "../../src/candidate-data";
import { CandidateList } from "../../src/candidate-list";
import { useSession } from "../../src/session";

export default function SavedScreen() {
  const { state } = useSession();
  if (state.status !== "candidate") return <AccountPage><AccountPanel /></AccountPage>;
  return <SavedJobs key={state.account.id} accountId={state.account.id} />;
}

function SavedJobs({ accountId }: { accountId: number }) {
  const { candidateRequest } = useSession();
  const { copy } = useCandidateCopy();
  const items = useQuery(savedQuery(accountId, candidateRequest));
  const rows = items.data?.saved.map(({ job_id, jobs }) => ({
    id: job_id, jobId: jobs ? job_id : undefined, title: jobs?.job_title ?? copy.unknownJob,
    details: [jobs?.employers?.company_name, jobs?.location].filter(Boolean).join(" · "),
  })) ?? [];
  return <CandidateList rows={rows} empty={copy.emptySaved} pending={items.isPending} error={items.error} refreshing={items.isRefetching} refresh={() => void items.refetch()} />;
}
