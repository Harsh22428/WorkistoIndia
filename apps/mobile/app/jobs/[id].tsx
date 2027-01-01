import { joiningLabels, contractFacts, remoteFields, remoteValueLabel } from "@workisto/shared";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect } from "react";
import { ok } from "../../src/candidate-data";
import { ApiError } from "../../src/api";
import { JobActions } from "../../src/job-actions";
import { dateLabel, jobTypeLabel, salary, timeRange } from "../../src/job-display";
import { parseJobId, readJob } from "../../src/jobs";
import { errorText, useLocale } from "../../src/locale";
import { useReportCopy } from "../../src/report-copy";
import { Action, Notice, color, radius, space, typography } from "../../src/ui";
import { useSession } from "../../src/session";

export default function JobDetailScreen() {
  const { id: routeId } = useLocalSearchParams<{ id?: string | string[] }>();
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const language = useLocale();
  const report = useReportCopy();
  const { locale, text } = language;
  const { state, candidateRequest } = useSession();
  const candidateId = state.status === "candidate" ? state.account.id : undefined;
  const id = parseJobId(routeId);
  const result = useQuery({
    queryKey: ["public-job", id],
    enabled: id !== undefined,
    queryFn: ({ signal }) => readJob(id!, signal),
  });
  const viewed = result.data?.job.id;
  useEffect(() => {
    if (!candidateId || !viewed) return;
    void candidateRequest(candidateId, `/api/candidate/job-views/${viewed}`, ok, { method: "POST" }).catch(() => {});
  }, [candidateId, candidateRequest, viewed]);

  function backToJobs() {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  async function open(url: string) {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(text.actionFailed);
    }
  }

  let content;
  if (!id || (result.error instanceof ApiError && result.error.status === 404)) {
    content = (
      <Notice title={text.unavailable} description={text.unavailableHint}>
        <Action label={text.backToJobs} onPress={backToJobs} secondary />
      </Notice>
    );
  } else if (result.isPending) {
    content = <Notice title={text.loading} />;
  } else if (result.isError) {
    content = (
      <Notice title={text.detailError} description={errorText(result.error, text)}>
        <Action label={text.retry} onPress={() => void result.refetch()} secondary />
      </Notice>
    );
  } else {
    const { job } = result.data;
    const type = jobTypeLabel(job.job_type, language);
    const shift = timeRange(job.shift_start, job.shift_end);
    const walkInTime = timeRange(job.walkin_start_time, job.walkin_end_time);
    const walkInDates = Array.from(new Set([dateLabel(job.walkin_start_date, locale), dateLabel(job.walkin_end_date, locale)]))
      .filter(Boolean)
      .join(" – ");
    const phone = job.walkin_contact_phone?.replace(/[\s()-]/g, "");
    const callUrl = phone && /^\+?\d{7,15}$/.test(phone) ? `tel:${phone}` : null;
    const mapsUrl = job.walkin_venue ? `https://maps.google.com/maps?q=${encodeURIComponent(job.walkin_venue)}` : null;
    const experience = job.experience_type === "fresher" ? text.fresher : job.experience_type === "both" ? text.both :
      job.experience_required ? text.years(new Intl.NumberFormat(locale).format(job.experience_required)) : null;

    content = (
      <>
        <View style={styles.summary}>
          {type && <Text style={styles.type}>{type}</Text>}
          <Text accessibilityRole="header" style={styles.title}>{job.job_title}</Text>
          {job.employers?.company_name && <Text style={styles.company}>{job.employers.company_name}</Text>}
          {job.location && <Text style={styles.body}>{job.location}</Text>}
          {job.employers?.verification_status === "verified" && <Text style={styles.verified}>{text.verified}</Text>}
          <Text style={styles.salary}>{salary(job, language)}</Text>
        </View>
        {(job.joining_urgency || experience || shift) && (
          <View style={styles.facts}>
            {job.joining_urgency && <Fact label={language.language === "hi" ? "कब जॉइन करना है" : "Joining urgency"} value={joiningLabels[job.joining_urgency][language.language]} />}
            {experience && <Fact label={text.experience} value={experience} />}
            {shift && <Fact label={text.shift} value={shift} />}
          </View>
        )}
        {job.contract_terms && <View style={styles.facts}>{contractFacts(job.contract_terms, language.language === "hi").map(([label, value]) => <Fact key={label} label={label} value={value} />)}</View>}
        {job.job_type === "walk_in" && (
          <View style={styles.walkIn}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{text.walkIn}</Text>
            {walkInDates ? <Text style={styles.body}>{walkInDates}</Text> : null}
            {walkInTime ? <Text style={styles.body}>{walkInTime}</Text> : null}
            {job.walkin_venue && <Text style={styles.body}>{job.walkin_venue}</Text>}
            {mapsUrl && <Action label={text.openMap} onPress={() => void open(mapsUrl)} />}
            {callUrl && <Action label={text.call} onPress={() => void open(callUrl)} secondary />}
          </View>
        )}
        {job.remote_details && <View style={styles.facts}>
          {remoteFields(job.remote_details, language.language === "hi").map(({ key, label }) => (
            <Fact key={key} label={label} value={remoteValueLabel(job.remote_details![key]!, language.language === "hi")} />
          ))}
        </View>}
        <JobActions jobId={job.id} walkIn={job.job_type === "walk_in"} questions={job.screening_questions} version={job.screening_version} />
        {job.job_description && (
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{text.about}</Text>
            <Text style={styles.body} selectable>{job.job_description}</Text>
          </View>
        )}
        {!!job.skills_required?.length && (
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{text.skills}</Text>
            <Text style={styles.body}>{job.skills_required.join(", ")}</Text>
          </View>
        )}
        <Action label={report.title} secondary onPress={() => router.push({ pathname: "/report-job", params: { job: String(job.id) } })} />
      </>
    );
  }

  return <ScrollView contentContainerStyle={[styles.page, { paddingBottom: bottom + 24 }]}>{content}</ScrollView>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.body}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: "100%", maxWidth: 680, alignSelf: "center", paddingHorizontal: space.lg, paddingTop: space.page, gap: space.lg },
  summary: { gap: space.sm, paddingHorizontal: space.xs },
  type: { ...typography.label, color: color.brand },
  title: { ...typography.title, fontSize: 28, lineHeight: 38, color: color.text, letterSpacing: -0.5 },
  company: { ...typography.body, color: color.text, fontWeight: "600" },
  body: { ...typography.body, color: color.subtle },
  verified: { ...typography.label, color: color.success, fontWeight: "700" },
  salary: { ...typography.heading, marginTop: space.xs, color: color.brandDark, fontVariant: ["tabular-nums"] },
  facts: { flexDirection: "row", flexWrap: "wrap", gap: space.md, padding: space.lg, borderColor: color.border, borderWidth: 1, borderRadius: radius.md, backgroundColor: color.surface },
  fact: { flex: 1, minWidth: 135, gap: space.xs },
  label: { ...typography.label, color: color.text, fontWeight: "700" },
  walkIn: { padding: space.lg, gap: space.md, borderRadius: radius.md, backgroundColor: color.panel },
  section: { paddingHorizontal: space.xs, gap: space.sm },
  sectionTitle: { ...typography.heading, color: color.text },
});
