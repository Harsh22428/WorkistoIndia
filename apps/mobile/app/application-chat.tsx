import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { RecruitmentThread, type RecruitmentReportReason } from "@workisto/shared";
import { randomUUID } from "expo-crypto";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Alert, StyleSheet, Text } from "react-native";
import { z } from "zod";
import { AccountPage, AccountPanel } from "../src/account-ui";
import { ok } from "../src/candidate-data";
import { parseJobId } from "../src/jobs";
import { useProfileCopy } from "../src/profile-copy";
import { useSession } from "../src/session";
import { Action, Field, Notice, color } from "../src/ui";

const sent = z.object({ id: z.number() });

export default function ApplicationChatScreen() {
  const { state } = useSession();
  const { application } = useLocalSearchParams<{ application?: string }>();
  const id = parseJobId(application);
  const { language } = useProfileCopy();
  return <AccountPage>{state.status !== "candidate" ? <AccountPanel /> : id
    ? <Chat key={`${state.account.id}:${id}`} accountId={state.account.id} id={id} />
    : <Notice title={language === "hi" ? "बातचीत उपलब्ध नहीं है" : "Conversation unavailable"} />}</AccountPage>;
}

function Chat({ accountId, id }: { accountId: number; id: number }) {
  const { candidateRequest } = useSession();
  const { copy, language, locale, problem, text } = useProfileCopy();
  const hindi = language === "hi";
  const path = `/api/recruitment/applications/${id}` as const;
  const [draft, setDraft] = useState("");
  const [reportMessage, setReportMessage] = useState<string>();
  const pending = useRef<{ body: string; request_id: string }>(undefined);
  const marked = useRef(0);
  const conversation = useInfiniteQuery({
    queryKey: ["candidate", accountId, "chat", id], initialPageParam: null as number | null,
    queryFn: ({ signal, pageParam }) => candidateRequest(accountId, pageParam ? `${path}?before=${pageParam}` : path, RecruitmentThread, { signal }),
    getNextPageParam: (page) => page.next_before ?? undefined, refetchInterval: 15_000,
  });
  const latest = conversation.data?.pages[0];
  const read = useMutation({
    mutationFn: (through: number) => candidateRequest(accountId, `${path}/read`, ok, { method: "PUT", body: { through } }),
    onSuccess: (_result, through) => { marked.current = Math.max(marked.current, through); },
  });
  const latestUnread = latest?.messages.reduce((last, message) => !message.mine && !message.read_at ? Math.max(last, message.id) : last, 0) ?? 0;
  const markRead = read.mutate;
  useEffect(() => {
    if (latestUnread <= marked.current) return;
    markRead(latestUnread);
  }, [latestUnread, markRead]);
  const send = useMutation({
    mutationFn: (body: { body: string; request_id: string }) => candidateRequest(accountId, `${path}/messages`, sent, { method: "POST", body }),
    onSuccess: () => { pending.current = undefined; setDraft(""); return conversation.refetch(); },
  });
  const block = useMutation({
    mutationFn: (blocked: boolean) => candidateRequest(accountId, `${path}/block`, ok, { method: "PUT", body: { blocked } }),
    onSuccess: () => conversation.refetch(),
  });
  const report = useMutation({
    mutationFn: (body: { message_id: number; reason: RecruitmentReportReason }) => candidateRequest(accountId, `${path}/report`, ok, { method: "POST", body }),
    onSuccess: () => setReportMessage(hindi ? "रिपोर्ट भेज दी गई।" : "Report submitted."),
  });

  if (conversation.isPending) return <Notice title={copy.loading} />;
  if (!latest) return <Notice title={hindi ? "बातचीत उपलब्ध नहीं है" : "Conversation unavailable"} description={problem(conversation.error)}><Action label={text.retry} onPress={() => void conversation.refetch()} secondary /></Notice>;
  const messages = [...conversation.data!.pages].reverse().flatMap((page) => page.messages);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Kolkata" });

  function sendMessage() {
    const body = draft.trim();
    if (!body || send.isPending) return;
    if (pending.current?.body !== body) pending.current = { body, request_id: randomUUID() };
    send.mutate(pending.current);
  }

  function reportOptions(message_id: number) {
    setReportMessage(undefined);
    Alert.alert(hindi ? "संदेश की रिपोर्ट करें" : "Report this message", undefined, [
      { text: copy.cancel, style: "cancel" },
      { text: hindi ? "उत्पीड़न" : "Harassment", onPress: () => report.mutate({ message_id, reason: "harassment" }) },
      { text: hindi ? "धोखाधड़ी" : "Fraud", onPress: () => report.mutate({ message_id, reason: "fraud" }) },
    ]);
  }

  return <>
    {conversation.hasNextPage && <Action label={hindi ? "पुराने संदेश" : "Load older messages"} secondary busy={conversation.isFetchingNextPage} onPress={() => void conversation.fetchNextPage()} />}
    {messages.length === 0 && <Notice title={hindi ? "अभी कोई संदेश नहीं है" : "No messages yet"} />}
    {messages.map((message) => <Notice key={message.id} title={message.mine ? (hindi ? "आप" : "You") : (hindi ? "नियोक्ता" : "Employer")}>
      <Text selectable style={styles.body}>{message.body}</Text>
      <Text style={styles.meta}>{dates.format(new Date(message.created_at))}{message.mine && message.read_at ? (hindi ? " · पढ़ा गया" : " · Read") : ""}</Text>
      {!message.mine && <Action label={hindi ? "संदेश की रिपोर्ट करें" : "Report message"} secondary busy={report.isPending} onPress={() => reportOptions(message.id)} />}
    </Notice>)}
    {latest.can_send ? <>
      <Field label={hindi ? "संदेश" : "Message"} value={draft} onChangeText={setDraft} editable={!send.isPending} multiline maxLength={1000} />
      {!!draft.trim() && <Action label={hindi ? "भेजें" : "Send"} busy={send.isPending} onPress={sendMessage} />}
    </> : <Notice title={hindi ? "संदेश भेजना बंद है" : "Conversation is read-only"} />}
    {reportMessage && <Text accessibilityLiveRegion="polite" style={styles.meta}>{reportMessage}</Text>}
    {read.error && latestUnread > marked.current && <>
      <Text accessibilityLiveRegion="polite" style={styles.meta}>{hindi ? "संदेश पढ़े हुए चिह्नित नहीं हो सके।" : "Could not mark messages as read."} {problem(read.error)}</Text>
      <Action label={text.retry} secondary busy={read.isPending} onPress={() => markRead(latestUnread)} />
    </>}
    {(send.error || block.error || report.error || conversation.isRefetchError) && <Text accessibilityLiveRegion="polite" style={styles.meta}>{problem(send.error ?? block.error ?? report.error ?? conversation.error)}</Text>}
    <Action label={latest.blocked_by_me ? (hindi ? "अनब्लॉक करें" : "Unblock conversation") : (hindi ? "ब्लॉक करें" : "Block conversation")} secondary busy={block.isPending} onPress={() => block.mutate(!latest.blocked_by_me)} />
  </>;
}

const styles = StyleSheet.create({ body: { color: color.text, fontSize: 16 }, meta: { color: color.subtle, fontSize: 14 } });
