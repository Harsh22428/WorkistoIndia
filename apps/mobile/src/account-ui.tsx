import { useRouter } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { PropsWithChildren } from "react";
import { useCandidateCopy } from "./candidate-copy";
import { useSession } from "./session";
import { Action, Notice, color } from "./ui";

export function AccountPanel({ job }: { job?: number }) {
  const { state, restore } = useSession();
  const { copy, text, problem } = useCandidateCopy();
  const router = useRouter();
  if (state.status === "candidate") return null;
  if (state.status === "loading") return <Notice title={copy.checkingAccount} />;
  if (state.status === "error") return (
    <Notice title={copy.accountError} description={problem(state.error)}>
      <Action label={text.retry} onPress={() => void restore()} />
    </Notice>
  );
  return (
    <Notice title={copy.signIn} description={copy.signInHint}>
      <Action label={copy.signIn} onPress={() => router.push({ pathname: "/sign-in", params: job ? { job: String(job) } : {} })} />
    </Notice>
  );
}

export function AccountPage({ children }: PropsWithChildren) {
  const { bottom } = useSafeAreaInsets();
  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : "height"}>
    <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={[styles.page, { paddingBottom: Math.max(bottom, 20) + 20 }]}>{children}</ScrollView>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.surface },
  page: { width: "100%", maxWidth: 600, alignSelf: "center", paddingHorizontal: 24, paddingTop: 16, gap: 24 },
});
