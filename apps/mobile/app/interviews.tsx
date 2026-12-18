import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { z } from "zod";
import { AccountPage, AccountPanel } from "../src/account-ui";
import { parseJobId } from "../src/jobs";
import { useProfileCopy } from "../src/profile-copy";
import { useSession } from "../src/session";
import { Action, Notice, color } from "../src/ui";

const interviews = z.object({ interviews: z.array(z.object({
  id: z.number().int().positive(), application_id: z.number().int().positive(), scheduled_at: z.string(),
  mode: z.enum(["online", "offline", "phone"]), location: z.string().nullish(), link: z.string().nullish(),
  documents_to_bring: z.array(z.string()), instructions: z.string().nullish(), share_contact: z.boolean(),
  applications: z.object({ jobs: z.object({ job_title: z.string() }).nullish() }).nullish(),
})) });

function meetingLink(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.toString() : null;
  } catch { return null; }
}

export default function InterviewsScreen() {
  const { application } = useLocalSearchParams<{ application?: string }>();
  const { state } = useSession();
  const id = parseJobId(application);
  return <AccountPage>{state.status === "candidate" ? <Interviews key={state.account.id} accountId={state.account.id} applicationId={id} /> : <AccountPanel />}</AccountPage>;
}

function Interviews({ accountId, applicationId }: { accountId: number; applicationId?: number }) {
  const { candidateRequest } = useSession();
  const { copy, profile, text, locale, problem } = useProfileCopy();
  const [actionError, setActionError] = useState<string | null>(null);
  const [calling, setCalling] = useState<number | null>(null);
  const data = useQuery({
    queryKey: ["candidate", accountId, "interviews", applicationId],
    queryFn: ({ signal }) => candidateRequest(accountId, applicationId ? `/api/candidate/interviews?application_id=${applicationId}` : "/api/candidate/interviews", interviews, { signal }),
  });
  const times = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

  async function open(link: string) {
    setActionError(null);
    try { await Linking.openURL(link); }
    catch { setActionError(text.actionFailed); }
  }

  async function call(id: number) {
    if (calling) return;
    setCalling(id);
    setActionError(null);
    try {
      const { phone } = await candidateRequest(accountId, `/api/candidate/interviews/${id}/contact`, z.object({ phone: z.string() }));
      const normalized = phone.replace(/[\s()-]/g, "");
      if (!/^\+?\d{7,15}$/.test(normalized)) throw new Error();
      await open(`tel:${normalized}`);
    } catch {
      setActionError(profile.contactUnavailable);
      void data.refetch();
    } finally { setCalling(null); }
  }

  if (data.isPending) return <Notice title={copy.loading} />;
  if (!data.data) return <Notice title={copy.failed} description={problem(data.error)}><Action label={text.retry} onPress={() => void data.refetch()} /></Notice>;
  if (!data.data.interviews.length) return <Notice title={profile.noInterview} />;
  return (
    <>
      {actionError && <Text style={styles.body} accessibilityLiveRegion="polite">{actionError}</Text>}
      {data.data.interviews.map((item) => {
        const instant = Date.parse(item.scheduled_at);
        const time = Number.isFinite(instant) ? `${times.format(instant)} IST` : item.scheduled_at;
        const link = meetingLink(item.link);
        return <Notice key={item.id} title={item.applications?.jobs?.job_title || profile.interview} description={`${time} · ${profile[item.mode]}`}>
          {!!item.location && <Text style={styles.body}>{item.location}</Text>}
          {item.documents_to_bring.length > 0 && <View style={styles.details}>
            <Text style={styles.label}>{profile.documents}</Text>
            {item.documents_to_bring.map((document, index) => <Text key={index} style={styles.body}>• {document}</Text>)}
          </View>}
          {!!item.instructions && <View style={styles.details}><Text style={styles.label}>{profile.instructions}</Text><Text style={styles.body}>{item.instructions}</Text></View>}
          {link && <Action label={profile.join} secondary onPress={() => void open(link)} />}
          {item.share_contact && <Action label={text.call} secondary busy={calling === item.id} onPress={() => void call(item.id)} />}
        </Notice>;
      })}
    </>
  );
}

const styles = StyleSheet.create({ body: { fontSize: 15, color: color.subtle, lineHeight: 23 }, label: { fontWeight: "700", color: color.text }, details: { gap: 4 } });
