import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { Share, Text, View } from "react-native";
import { httpBase } from "./api";
import { useCandidateCopy } from "./candidate-copy";
import { SaveJobButton } from "./job-actions";
import { useSession } from "./session";
import { Action, color, space } from "./ui";
import type { JobSummary } from "./jobs";

export function JobCardActions({ job }: { job: JobSummary }) {
  const { state } = useSession();
  const router = useRouter();
  const { copy, language, problem } = useCandidateCopy();
  const share = useMutation({
    mutationFn: () => Share.share({
      message: [job.job_title, job.employers?.company_name, job.location,
        `${httpBase(process.env.EXPO_PUBLIC_WEB_BASE_URL)}/jobs/${job.id}`].filter(Boolean).join("\n"),
    }),
  });
  return <View style={{ gap: space.xs }}>
    <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
      {state.status === "candidate" ? <SaveJobButton key={state.account.id} accountId={state.account.id} jobId={job.id} />
        : <Action secondary busy={state.status === "loading"} label={copy.save} onPress={() => router.push({ pathname: "/sign-in", params: { job: String(job.id) } })} />}
      <Action secondary label={language === "hi" ? "शेयर करें" : "Share job"} busy={share.isPending} onPress={() => share.mutate()} />
    </View>
    {!!share.error && <Text accessibilityLiveRegion="polite" style={{ color: color.subtle }}>{problem(share.error)}</Text>}
  </View>;
}
