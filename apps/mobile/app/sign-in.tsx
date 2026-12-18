import { LoginIdentifierSchema } from "@workisto/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AccountPage } from "../src/account-ui";
import { AuthForm, AuthIntro, PasswordField } from "../src/auth-ui";
import { useAccessCopy } from "../src/access-copy";
import { parseJobId } from "../src/jobs";
import { useSession } from "../src/session";
import { Action, Field, color } from "../src/ui";

export default function SignInScreen() {
  const router = useRouter();
  const { job } = useLocalSearchParams<{ job?: string }>();
  const { copy, problem, access, language } = useAccessCopy();
  const { signIn } = useSession();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);
  const submitting = useRef(false);
  const hindi = language === "hi";

  async function submit() {
    if (submitting.current) return;
    const parsed = LoginIdentifierSchema.safeParse({ identifier: identifier.trim(), password });
    setInvalid(!parsed.success);
    if (!parsed.success) return;
    submitting.current = true;
    setBusy(true);
    setFailure(null);
    try {
      await signIn(parsed.data.identifier, parsed.data.password);
      setPassword("");
      const id = parseJobId(job);
      if (id !== undefined) router.dismissTo({ pathname: "/jobs/[id]", params: { id: String(id) } });
      else if (router.canGoBack()) router.back();
      else router.replace("/");
    } catch (error) {
      setFailure(error);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <AccountPage>
      <AuthIntro title={access.welcome} description={copy.signInHint} />
      <AuthForm>
      <Field label={copy.identifier} value={identifier} onChangeText={(value) => { setIdentifier(value); setInvalid(false); setFailure(null); }} autoCapitalize="none" autoCorrect={false} autoComplete="username" maxLength={255} editable={!busy} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordField.current?.focus()} />
      <PasswordField
        ref={passwordField}
        label={copy.password}
        value={password}
        onChangeText={(value) => { setPassword(value); setInvalid(false); setFailure(null); }}
        autoComplete="current-password"
        autoCapitalize="none"
        autoCorrect={false}
        editable={!busy}
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      {(invalid || Boolean(failure)) && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{invalid ? copy.invalidLogin : problem(failure)}</Text>}
      <Action label={copy.signIn} onPress={() => void submit()} busy={busy} icon="arrow-forward" />
      {!busy && <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/account-access", params: { mode: "reset", job } })} style={styles.textAction}><Text style={styles.textActionLabel}>{access.reset}</Text></Pressable>}
      </AuthForm>
      {!busy && <View style={styles.createAccount}>
        <Text style={styles.description}>{hindi ? "Jobodaya पर नए हैं?" : "New to Jobodaya?"}</Text>
        <Action label={access.create} secondary onPress={() => router.push({ pathname: "/account-access", params: { mode: "create", job } })} />
      </View>}
    </AccountPage>
  );
}

const styles = StyleSheet.create({
  description: { fontSize: 15, lineHeight: 23, color: color.subtle },
  error: { fontSize: 15, lineHeight: 23, color: color.error, backgroundColor: color.errorSurface, borderRadius: 12, padding: 14 },
  textAction: { minHeight: 48, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  textActionLabel: { fontSize: 15, lineHeight: 22, fontWeight: "600", color: color.brand, textAlign: "center" },
  createAccount: { paddingTop: 2, gap: 12 },
});
