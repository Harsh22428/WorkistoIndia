import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { AppState } from "react-native";
import { ApiError, retryRead } from "../src/api";
import { useAccessCopy } from "../src/access-copy";
import { LocaleProvider, useLocale } from "../src/locale";
import { useProfileCopy } from "../src/profile-copy";
import { useReportCopy } from "../src/report-copy";
import { PushController } from "../src/push-ui";
import { SessionProvider } from "../src/session";
import { color } from "../src/ui";
import { LanguageButton } from "../src/brand";

const queries = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: retryRead,
      retryDelay: (attempt, error) => Math.max(
        600 * 2 ** attempt + Math.random() * 300,
        error instanceof ApiError ? error.retryAfterMs ?? 0 : 0,
      ),
    },
  },
});

function Routes() {
  const { text } = useLocale();
  const { copy, profile } = useProfileCopy();
  const { access, language } = useAccessCopy();
  const report = useReportCopy();
  return (
    <Stack screenOptions={{ headerTintColor: color.text, headerStyle: { backgroundColor: color.surface }, headerShadowVisible: false, headerTitleStyle: { fontSize: 19, fontWeight: "700" }, contentStyle: { backgroundColor: color.page } }}>
      <Stack.Screen name="(main)" options={{ headerShown: false }} />
      <Stack.Screen name="jobs/[id]" options={{ title: text.details }} />
      <Stack.Screen name="sign-in" options={{ title: copy.signIn, headerRight: () => <LanguageButton /> }} />
      <Stack.Screen name="account-access" options={({ route }) => ({ title: (route.params as { mode?: string } | undefined)?.mode === "reset" ? access.reset : access.create, headerRight: () => <LanguageButton /> })} />
      <Stack.Screen name="resume" options={{ title: profile.resume }} />
      <Stack.Screen name="career-tools" options={{ title: language === "hi" ? "करियर टूल" : "Career tools" }} />
      <Stack.Screen name="application-chat" options={{ title: language === "hi" ? "आवेदन के संदेश" : "Application messages" }} />
      <Stack.Screen name="inbox" options={{ title: copy.inbox }} />
      <Stack.Screen name="interviews" options={{ title: profile.interviewDetails }} />
      <Stack.Screen name="recommendations" options={{ title: profile.recommendations }} />
      <Stack.Screen name="report-job" options={{ title: report.title }} />
      <Stack.Screen name="onboarding" options={{ title: profile.edit }} />
      <Stack.Screen name="delete-account" options={{ title: access.deleteAccount }} />
      <Stack.Screen name="support" options={{ title: language === "hi" ? "मदद और गोपनीयता" : "Help and privacy" }} />
    </Stack>
  );
}

export default function RootLayout() {
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"));
    return () => listener.remove();
  }, []);
  return (
    <QueryClientProvider client={queries}>
      <LocaleProvider>
        <SessionProvider>
          <StatusBar style="dark" />
          <PushController />
          <Routes />
        </SessionProvider>
      </LocaleProvider>
    </QueryClientProvider>
  );
}
