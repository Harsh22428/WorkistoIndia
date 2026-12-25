import { useQueryClient } from "@tanstack/react-query";
import type * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { useLocale } from "./locale";
import { pushAvailable, stopPush, synchronizePush } from "./push";
import { useSession } from "./session";
import { Action, Notice } from "./ui";

export function PushController() {
  const { state, candidateRequest } = useSession();
  const accountId = state.status === "candidate" ? state.account.id : undefined;
  const ready = state.status === "candidate" || state.status === "guest";
  const router = useRouter();
  const cache = useQueryClient();
  useEffect(() => {
    if (!pushAvailable || !ready) return;
    const Notifications: typeof import("expo-notifications") = require("expo-notifications");
    const sync = (token?: Notifications.DevicePushToken) => { void synchronizePush(accountId, candidateRequest, false, token).catch(() => undefined); };
    sync();
    const foreground = AppState.addEventListener("change", (status) => { if (status === "active") sync(); });
    const rotate = Notifications.addPushTokenListener((token) => sync(token));
    const received = Notifications.addNotificationReceivedListener(() => {
      if (accountId) void cache.invalidateQueries({ queryKey: ["candidate", accountId, "inbox"] });
    });
    const open = (event: Notifications.NotificationResponse | null) => {
      const id = event?.notification.request.content.data?.notification_id;
      if (!accountId || typeof id !== "string" || !/^\d+$/.test(id)) return;
      void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
      void cache.invalidateQueries({ queryKey: ["candidate", accountId, "inbox"] });
      router.push({ pathname: "/inbox", params: { notification: id } });
    };
    open(Notifications.getLastNotificationResponse());
    const opened = Notifications.addNotificationResponseReceivedListener(open);
    return () => { foreground.remove(); rotate.remove(); received.remove(); opened.remove(); };
  }, [accountId, ready, candidateRequest, router, cache]);
  return null;
}

export function PushPreferences({ accountId }: { accountId: number }) {
  const { candidateRequest } = useSession();
  const { language } = useLocale();
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);
  if (!pushAvailable) return null;
  const hindi = language === "hi";
  async function change(enable: boolean) {
    if (busy) return;
    setBusy(true);
    try {
      if (!enable) await stopPush(accountId);
      const enabled = enable && await synchronizePush(accountId, candidateRequest, true);
      setMessage(enable && !enabled ? (hindi ? "Android सेटिंग में सूचनाओं की अनुमति दें।" : "Allow notifications in Android settings to turn on alerts.") :
        enabled ? (hindi ? "सूचनाएँ चालू हैं।" : "Alerts are on.") : (hindi ? "सूचनाएँ बंद हैं।" : "Alerts are off."));
    } catch { setMessage(hindi ? "बदलाव सिंक नहीं हुआ। फिर कोशिश करें।" : "Could not sync this change. Try again when connected."); }
    finally { setBusy(false); }
  }
  return <Notice title={hindi ? "आवेदन की सूचनाएँ" : "Application alerts"} description={message ?? (hindi ? "आपकी सभी सूचनाएँ इनबॉक्स में रहेंगी।" : "Your updates stay in the inbox either way.")}>
    <Action label={hindi ? "सूचनाएँ चालू करें" : "Turn on alerts"} busy={busy} onPress={() => void change(true)} />
    {!busy && <Action label={hindi ? "सूचनाएँ बंद करें" : "Turn off alerts"} secondary onPress={() => void change(false)} />}
  </Notice>;
}
