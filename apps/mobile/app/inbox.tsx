import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { z } from "zod";
import { AccountPage, AccountPanel } from "../src/account-ui";
import { ok } from "../src/candidate-data";
import { useProfileCopy } from "../src/profile-copy";
import { useSession } from "../src/session";
import { Action, Notice, color } from "../src/ui";

const id = z.number().int().positive().safe();
const notification = z.object({
  id, title: z.string().nullish(), message: z.string(), status: z.enum(["read", "unread"]),
  created_at: z.string(), notification_type: z.string(),
  meta: z.object({ job_id: id.nullish(), application_id: id.nullish(), chat_application_id: id.nullish(), employer_phone: z.string().nullish() }).nullish(),
});
const notifications = z.object({ notifications: z.array(notification) });
const preferences = z.object({ followup_push: z.boolean(), followup_quiet: z.boolean(), followup_whatsapp: z.boolean() });
const selectedNotification = z.object({ notification });

export default function InboxScreen() {
  const { state } = useSession();
  if (state.status !== "candidate") return <AccountPage><AccountPanel /></AccountPage>;
  return <Inbox key={state.account.id} accountId={state.account.id} />;
}

function Inbox({ accountId }: { accountId: number }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ notification?: string }>();
  const notificationId = id.safeParse(Number(params.notification));
  const { candidateRequest } = useSession();
  const { copy, profile, text, problem, locale, language } = useProfileCopy();
  const queryKey = ["candidate", accountId, "inbox"] as const;
  const cache = useQueryClient();
  const query = useQuery({ queryKey, queryFn: ({ signal }) => candidateRequest(accountId, "/api/notifications", notifications, { signal }) });
  const target = notificationId.success && !query.data?.notifications.some((item) => item.id === notificationId.data) ? notificationId.data : undefined;
  const selected = useQuery({
    queryKey: [...queryKey, target], enabled: !!target && !query.isPending,
    queryFn: ({ signal }) => candidateRequest(accountId, `/api/notifications/${target}`, selectedNotification, { signal }),
  });
  const read = useMutation({
    mutationFn: (ids: number[] | null) => candidateRequest(accountId, "/api/notifications/read", ok, { method: "PUT", body: ids ? { ids } : {} }),
    onSuccess: (_, ids) => {
      cache.setQueryData<z.infer<typeof notifications>>(queryKey, (previous) => previous && ({ notifications: previous.notifications.map((item) =>
        ids && !ids.includes(item.id) ? item : { ...item, status: "read" },
      ) }));
      if (target && (!ids || ids.includes(target))) cache.setQueryData<z.infer<typeof selectedNotification>>([...queryKey, target], (previous) => previous && ({ notification: { ...previous.notification, status: "read" } }));
    },
  });
  const prefKey = ["candidate", accountId, "followup-settings"];
  const prefs = useQuery({ queryKey: prefKey, queryFn: ({ signal }) => candidateRequest(accountId, "/api/notifications/followup-settings", preferences, { signal }) });
  const setting = useMutation({
    mutationFn: (change: Partial<z.infer<typeof preferences>>) => candidateRequest(accountId, "/api/notifications/followup-settings", preferences, { method: "PATCH", body: change }),
    onSuccess: (value) => cache.setQueryData(prefKey, value),
  });
  const opened = useRef<number | null>(null);
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
  const items = query.data?.notifications ?? [];
  const focused = notificationId.success && (items.find((item) => item.id === notificationId.data) ?? selected.data?.notification);
  const visible = focused ? [focused, ...items.filter((item) => item.id !== focused.id)] : items;

  const markOpened = read.mutate;
  useEffect(() => {
    if (focused && focused.status === "unread" && opened.current !== focused.id) {
      opened.current = focused.id;
      markOpened([focused.id]);
    }
  }, [focused, markOpened]);

  const { bottom } = useSafeAreaInsets();
  const labels = language === "hi" ? {
    followup_push: "अनपढ़े अपडेट के रिमाइंडर", followup_quiet: "रात 10 से सुबह 8 बजे तक शांत (IST)", followup_whatsapp: "ज़रूरी अपडेट के लिए WhatsApp रिमाइंडर",
    on: "चालू", off: "बंद",
  } : {
    followup_push: "Reminders for unread updates", followup_quiet: "Quiet from 10 pm to 8 am IST", followup_whatsapp: "Allow critical WhatsApp reminders",
    on: "On", off: "Off",
  };
  return (
    <FlatList data={visible} keyExtractor={(item) => String(item.id)} contentContainerStyle={[styles.list, { paddingBottom: bottom + 24 }]}
      onRefresh={() => void query.refetch()} refreshing={query.isRefetching}
      ItemSeparatorComponent={() => <View style={styles.divider} />}
      ListHeaderComponent={(
        <View style={styles.header}>
          {prefs.data && (["followup_push", "followup_quiet", "followup_whatsapp"] as const).map(key =>
            <Action key={key} secondary busy={setting.isPending && setting.variables !== undefined && key in setting.variables}
              disabled={(setting.isPending && !(setting.variables !== undefined && key in setting.variables)) || (key !== "followup_push" && !prefs.data?.followup_push)}
              label={`${labels[key]} · ${prefs.data?.[key] ? labels.on : labels.off}`}
              onPress={() => setting.mutate({ [key]: !prefs.data?.[key] })} />)}
          {prefs.isError && <Action label={text.retry} secondary onPress={() => void prefs.refetch()} />}
          {setting.isError && <Text accessibilityLiveRegion="polite" style={styles.error}>{problem(setting.error)}</Text>}
          {visible.some((item) => item.status === "unread") && <Action label={profile.markAll} secondary busy={read.isPending} onPress={() => read.mutate(null)} />}
          {(read.error || query.isRefetchError) && <Text accessibilityLiveRegion="polite" style={styles.error}>{problem(read.error ?? query.error)}</Text>}
        </View>
      )}
      ListEmptyComponent={query.isPending ? <Notice title={copy.loading} /> : query.isError ? (
        <Notice title={copy.failed} description={problem(query.error)}><Action label={text.retry} onPress={() => void query.refetch()} /></Notice>
      ) : <Notice title={profile.inboxEmpty} />}
      renderItem={({ item }) => {
        const markOpened = () => { if (item.status === "unread") read.mutate([item.id]); };
        const recorded = Date.parse(item.created_at);
        const oldPhone = item.meta?.employer_phone;
        const message = oldPhone ? item.message.replaceAll(oldPhone, "").trim() : item.message;
        return (
          <Notice title={item.title || copy.inbox} description={message}>
            <Text style={styles.body}>{[item.status === "unread" ? profile.unread : null, Number.isFinite(recorded) ? dates.format(recorded) : null].filter(Boolean).join(" · ")}</Text>
            {item.meta?.job_id && <Action label={text.details} secondary onPress={() => { markOpened(); router.push({ pathname: "/jobs/[id]", params: { id: String(item.meta?.job_id) } }); }} />}
            {item.meta?.chat_application_id && <Action label={language === "hi" ? "संदेश पढ़ें" : "Open conversation"} secondary onPress={() => { markOpened(); router.push({ pathname: "/application-chat", params: { application: String(item.meta?.chat_application_id) } }); }} />}
            {item.notification_type === "interview" && <Action label={profile.interviewDetails} secondary onPress={() => { markOpened(); router.push({ pathname: "/interviews", params: item.meta?.application_id ? { application: String(item.meta.application_id) } : {} }); }} />}
            {item.status === "unread" && <Action label={profile.markRead} secondary busy={read.isPending} onPress={() => read.mutate([item.id])} />}
          </Notice>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { width: "100%", maxWidth: 680, alignSelf: "center", padding: 16, paddingBottom: 40 },
  header: { marginBottom: 12, gap: 8 }, divider: { height: 10 },
  body: { fontSize: 14, lineHeight: 21, color: color.subtle },
  error: { fontSize: 14, lineHeight: 21, color: color.error },
});
