import { randomUUID } from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { z } from "zod";
import { AccountPage, AccountPanel } from "../src/account-ui";
import { useCandidateCopy } from "../src/candidate-copy";
import { parseJobId } from "../src/jobs";
import { useReportCopy } from "../src/report-copy";
import { useSession } from "../src/session";
import { Action, Field, Notice, color } from "../src/ui";

export default function ReportJobScreen() {
  const { job } = useLocalSearchParams<{ job?: string }>();
  const jobId = parseJobId(job);
  const { state } = useSession();
  const { text } = useCandidateCopy();
  return <AccountPage>{!jobId ? <Notice title={text.unavailable} /> : state.status === "candidate" ? (
    <ReportForm key={`${state.account.id}:${jobId}`} accountId={state.account.id} jobId={jobId} />
  ) : <AccountPanel job={jobId} />}</AccountPage>;
}

function ReportForm({ accountId, jobId }: { accountId: number; jobId: number }) {
  const labels = useReportCopy();
  const { text, problem } = useCandidateCopy();
  const { candidateRequest } = useSession();
  const router = useRouter();
  const [reason, setReason] = useState<keyof typeof labels.options | null>(null);
  const [details, setDetails] = useState("");
  const [reference, setReference] = useState<number | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const requestId = useRef<string | null>(null);

  async function submit() {
    if (!reason || running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      requestId.current ??= randomUUID();
      const { id } = await candidateRequest(accountId, "/api/candidate/job-reports", z.object({ id: z.number().int().positive() }), {
        method: "POST", body: { job_id: jobId, request_id: requestId.current, reason, details: details.trim() || undefined },
      });
      setReference(id);
    } catch (failure) { setError(failure); }
    finally { setBusy(false); running.current = false; }
  }

  if (reference) return <Notice title={labels.sent} description={`${labels.reference} ${reference}`}>
    <Action label={text.backToJobs} onPress={() => router.navigate("/")} />
  </Notice>;

  return <>
    <Notice title={labels.title} description={labels.description} />
    <View style={styles.choices}>
      {(Object.keys(labels.options) as (keyof typeof labels.options)[]).map((choice) => (
        <Pressable key={choice} accessibilityRole="radio" accessibilityState={{ checked: reason === choice, disabled: busy }} disabled={busy}
          onPress={() => { if (reason !== choice) requestId.current = null; setReason(choice); }} style={styles.choice}>
          <Text style={styles.label}>{reason === choice ? "●  " : "○  "}{labels.options[choice]}</Text>
        </Pressable>
      ))}
    </View>
    <Field label={labels.details} multiline maxLength={500} value={details} editable={!busy} onChangeText={(value) => { requestId.current = null; setDetails(value); }} />
    {!!error && <Text style={styles.label} accessibilityLiveRegion="polite">{problem(error)}</Text>}
    {reason && <Action label={labels.submit} busy={busy} onPress={() => void submit()} />}
  </>;
}

const styles = StyleSheet.create({
  choices: { gap: 8 }, choice: { minHeight: 48, justifyContent: "center", paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: color.border },
  label: { color: color.text, fontSize: 15 },
});
