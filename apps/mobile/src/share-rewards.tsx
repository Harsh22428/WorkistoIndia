import { useQuery, useMutation } from "@tanstack/react-query";
import { Share } from "react-native";
import { z } from "zod";
import { httpBase } from "./api";
import { useProfileCopy } from "./profile-copy";
import { useSession } from "./session";
import { Action, Notice } from "./ui";

const rewardSummary = z.object({ code: z.string().regex(/^C-[A-F0-9]{24}$/), qualified: z.number().int().nonnegative(),
  priority_until: z.string().nullable(), resume_unlocked: z.boolean() });

export function useShareRewards(accountId: number) {
  const { candidateRequest } = useSession();
  return useQuery({ queryKey: ["candidate", accountId, "share-rewards"],
    queryFn: ({ signal }) => candidateRequest(accountId, "/api/candidate/share-rewards", rewardSummary, { signal }) });
}

export function CandidateShareRewards({ accountId }: { accountId: number }) {
  const { language, problem, text } = useProfileCopy();
  const hindi = language === "hi";
  const format = new Intl.NumberFormat(hindi ? "hi-IN" : "en-IN");
  const summary = useShareRewards(accountId);
  const share = useMutation({ mutationFn: (code: string) => Share.share({
    message: `${httpBase(process.env.EXPO_PUBLIC_WEB_BASE_URL)}/ref/candidate?ref=${encodeURIComponent(code)}`,
  }) });
  return <Notice title={hindi ? "रेफ़रल और रिवॉर्ड" : "Referral rewards"} description={summary.isError ? problem(summary.error)
    : share.isError ? problem(share.error) : summary.data ? (hindi ? `योग्य रेफ़रल: ${format.format(summary.data.qualified)}। दोस्त की प्रोफ़ाइल 80% होने पर गिनती होती है।`
    : `Qualified referrals: ${format.format(summary.data.qualified)}. A friend qualifies at 80% profile completion.`) : text.loading}>
    {summary.isError ? <Action label={text.retry} onPress={() => void summary.refetch()} secondary /> : summary.data &&
      <Action label={hindi ? "अपना रेफ़रल लिंक भेजें" : "Share my candidate referral link"} busy={share.isPending} onPress={() => share.mutate(summary.data.code)} />}
  </Notice>;
}
