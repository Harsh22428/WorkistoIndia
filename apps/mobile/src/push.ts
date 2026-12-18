import { isRunningInExpoGo } from "expo";
import Constants from "expo-constants";
import { randomUUID } from "expo-crypto";
import type * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { z } from "zod";
import { requestApi } from "./api";
import { ok } from "./candidate-data";
import type { useSession } from "./session";

export const pushAvailable = !isRunningInExpoGo() && !!Constants.expoConfig?.extra?.candidatePush;
const channelId = "jobodaya-application-updates";
const storageKey = "candidate-push-registration-v1";
const storedShape = z.object({ accountId: z.number(), enabled: z.boolean(), registration_id: z.string().uuid(), revoke_secret: z.string().uuid(), registered_at: z.number().optional() });
type Registration = z.infer<typeof storedShape>;
type CandidateRequest = ReturnType<typeof useSession>["candidateRequest"];
let pending: Promise<unknown> = Promise.resolve();

function serialize<T>(action: () => Promise<T>) {
  const result = pending.then(action);
  pending = result.catch(() => undefined);
  return result;
}

async function read() {
  const value = await SecureStore.getItemAsync(storageKey);
  return value ? storedShape.parse(JSON.parse(value)) : null;
}

function device({ registration_id, revoke_secret }: Registration) { return { registration_id, revoke_secret }; }

async function erase(registration: Registration) {
  await SecureStore.setItemAsync(storageKey, JSON.stringify({ ...registration, enabled: false }));
  await requestApi("/api/notifications/revoke-device", ok, { method: "POST", body: device(registration), timeoutMs: 3_000 });
  await SecureStore.deleteItemAsync(storageKey);
}

export function stopPush(accountId?: number) {
  if (!pushAvailable) return Promise.resolve();
  return serialize(async () => {
    const Notifications: typeof import("expo-notifications") = require("expo-notifications");
    const registration = await read();
    if (!registration || (accountId !== undefined && registration.accountId !== accountId)) return;
    await Promise.allSettled([Notifications.dismissAllNotificationsAsync(), Notifications.clearLastNotificationResponseAsync()]);
    await erase(registration);
  });
}

export function synchronizePush(accountId: number | undefined, request: CandidateRequest, enable = false, rotated?: Notifications.DevicePushToken) {
  if (!pushAvailable) return Promise.resolve(false);
  return serialize(async () => {
    const Notifications: typeof import("expo-notifications") = require("expo-notifications");
    let registration = await read();
    if (registration && (!registration.enabled || registration.accountId !== accountId)) {
      await erase(registration);
      registration = null;
    }
    if (accountId === undefined || (!enable && !registration)) return false;

    if (enable) await Notifications.setNotificationChannelAsync(channelId, { name: "Application updates", importance: Notifications.AndroidImportance.DEFAULT });
    let permission = await Notifications.getPermissionsAsync();
    if (enable && !permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) {
      if (registration) await erase(registration);
      return false;
    }

    if (!enable && !rotated && registration?.registered_at && Date.now() - registration.registered_at < 12 * 60 * 60 * 1000) return true;

    const pushToken = rotated ?? await Notifications.getDevicePushTokenAsync();
    if (pushToken.type !== "android" || typeof pushToken.data !== "string") return false;
    if (!registration) {
      registration = { accountId, registration_id: randomUUID(), revoke_secret: randomUUID(), enabled: true };
      await SecureStore.setItemAsync(storageKey, JSON.stringify(registration));
    }
    await request(accountId, "/api/notifications/register-token", ok, { method: "POST", body: { token: pushToken.data, platform: "android", device: device(registration) } });
    await SecureStore.setItemAsync(storageKey, JSON.stringify({ ...registration, registered_at: Date.now() }));
    return true;
  });
}
