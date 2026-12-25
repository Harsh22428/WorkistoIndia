import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { currentScreeningAnswer, prepareScreeningAnswers, type ScreeningDraft, type ScreeningQuestion } from "@workisto/shared";
import { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { AccountPanel } from "./account-ui";
import { ApiError } from "./api";
import { useCandidateCopy } from "./candidate-copy";
import { applicationsQuery, applyResponse, ok, savedQuery } from "./candidate-data";
import { useSession } from "./session";
import { Action, Field, color } from "./ui";

type Job = { jobId: number; walkIn: boolean; questions?: ScreeningQuestion[]; version?: number };

export function JobActions(job: Job) {
  const { state } = useSession();
  if (state.status !== "candidate") return <AccountPanel job={job.jobId} />;
  return <CandidateActions key={`${state.account.id}:${job.jobId}`} accountId={state.account.id} {...job} />;
}

function CandidateActions({ accountId, jobId, walkIn, questions = [], version }: Job & { accountId: number }) {
  const { candidateRequest } = useSession();
  const { copy, text, problem } = useCandidateCopy();
  const cache = useQueryClient();
  const applicationOptions = applicationsQuery(accountId, candidateRequest);
  const applications = useQuery({ ...applicationOptions, enabled: !walkIn });
  const [screening, setScreening] = useState<ScreeningDraft>({});
  const [missing, setMissing] = useState(false);

  const apply = useMutation({
    mutationFn: async () => {
      try {
        const prepared = prepareScreeningAnswers(questions, screening);
        await candidateRequest(accountId, "/api/candidate/apply-job", applyResponse, {
          method: "POST", body: { job_id: jobId, screening_version: questions.length ? version : undefined, answers: prepared.answers },
        });
      } catch (error) {
        if (error instanceof ApiError && error.code === "already_applied") return;
        if (error instanceof ApiError && error.code === "screening_changed") {
          await cache.invalidateQueries({ queryKey: ["public-job", jobId] });
          throw error;
        }
        if (!(error instanceof ApiError) || error.kind === "configuration" || error.status === 401 || error.status === 403) throw error;
        const latest = await cache.fetchQuery({ ...applicationOptions, staleTime: 0 }).catch(() => null);
        if (latest?.applications.some((application) => application.job_id === jobId)) return;
        if (error.kind === "http" && (error.status ?? 500) < 500) throw error;
        throw new ApiError("response", undefined, undefined, "apply_unconfirmed");
      }
    },
    onSuccess: () => { setScreening({}); return cache.invalidateQueries({ queryKey: applicationOptions.queryKey }); },
  });

  const applied = apply.isSuccess || applications.data?.applications.some((application) => application.job_id === jobId);
  const error = apply.error || (!walkIn && applications.error);

  function confirm() {
    const prepared = prepareScreeningAnswers(questions, screening);
    setMissing(prepared.incomplete);
    if (prepared.incomplete) return;
    const disclosure = questions.length ? `${copy.applyDisclosure} ${copy.applyScreeningDisclosure}` : copy.applyDisclosure;
    Alert.alert(copy.applyConfirm, disclosure, [
      { text: copy.cancel, style: "cancel" },
      { text: copy.confirmApply, onPress: () => { if (!apply.isPending) apply.mutate(); } },
    ]);
  }

  return (
    <View style={styles.actions}>
      {applied ? <Text accessibilityLiveRegion="polite" style={styles.applied}>{copy.appliedLabel}</Text> : !walkIn && applications.data ? (
        <>
          {questions.length > 0 && <Text accessibilityRole="header" style={styles.applied}>{copy.screening}</Text>}
          {questions.map((question) => <Field key={question.id} label={`${question.prompt} (${question.required ? copy.required : copy.optional})`}
            value={currentScreeningAnswer(question, screening)} onChangeText={(answer) => setScreening((previous) => ({ ...previous, [question.id]: { prompt: question.prompt, answer } }))}
            editable={!apply.isPending} multiline maxLength={500} />)}
          {missing && <Text accessibilityLiveRegion="polite" style={styles.status}>{copy.screeningRequired}</Text>}
          <Action label={copy.apply} busy={apply.isPending} onPress={confirm} />
        </>
      ) : null}
      <SaveJobButton accountId={accountId} jobId={jobId} />
      {(!walkIn && applications.isPending) && <Text style={styles.status}>{copy.loading}</Text>}
      {!!error && <Text accessibilityLiveRegion="polite" style={styles.status}>{problem(error)}</Text>}
      {(!walkIn && applications.isError) && (
        <Action label={text.retry} secondary onPress={() => { void applications.refetch(); }} />
      )}
    </View>
  );
}

export function SaveJobButton({ accountId, jobId }: { accountId: number; jobId: number }) {
  const { candidateRequest } = useSession();
  const { copy, text, problem } = useCandidateCopy();
  const cache = useQueryClient();
  const savedOptions = savedQuery(accountId, candidateRequest);
  const saved = useQuery({ ...savedOptions, staleTime: 30_000 });
  const isSaved = saved.data?.saved.some((item) => item.job_id === jobId) ?? false;
  const save = useMutation({
    mutationFn: () => isSaved
      ? candidateRequest(accountId, `/api/candidate/save-job/${jobId}`, ok, { method: "DELETE" })
      : candidateRequest(accountId, "/api/candidate/save-job", ok, { method: "POST", body: { job_id: jobId } }),
    onSettled: () => cache.invalidateQueries({ queryKey: savedOptions.queryKey }),
  });

  return <View style={styles.actions}>
    {saved.data ? <Action label={isSaved ? copy.unsave : copy.save} busy={save.isPending} secondary onPress={() => save.mutate()} />
      : <Action label={saved.isError ? text.retry : copy.loading} secondary busy={saved.isPending} onPress={() => void saved.refetch()} />}
    {!!(save.error || saved.error) && <Text accessibilityLiveRegion="polite" style={[styles.status, styles.error]}>{problem(save.error || saved.error)}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  actions: { gap: 8 }, status: { color: color.subtle, fontSize: 15 }, error: { color: color.error },
  applied: { fontSize: 16, color: color.success, fontWeight: "700" },
});
