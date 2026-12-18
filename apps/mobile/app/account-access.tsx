import { LoginSchema, RegisterSchema, ResetPasswordSchema } from "@workisto/shared";
import * as WebBrowser from "expo-web-browser";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { z } from "zod";
import { useAccessCopy } from "../src/access-copy";
import { completeSignup, type SignupVerification } from "../src/access-flow";
import { AccountPage } from "../src/account-ui";
import { AuthForm, AuthIntro, AuthSteps, PasswordField } from "../src/auth-ui";
import { httpBase, requestApi } from "../src/api";
import { ok } from "../src/candidate-data";
import { parseJobId } from "../src/jobs";
import { Action, Field, Icon, color } from "../src/ui";

const sent = z.object({ sent: z.literal(true) });
const emptyForm = { name: "", email: "", mobile: "", password: "", confirmPassword: "", referral: "", otp: "" };

export default function AccountAccess() {
  const router = useRouter();
  const { mode, job, ref } = useLocalSearchParams<{ mode?: string; job?: string; ref?: string }>();
  const reset = mode === "reset";
  const { access, copy, accessProblem, language } = useAccessCopy();
  const [form, setForm] = useState({ ...emptyForm, referral: typeof ref === "string" ? ref.slice(0, 32) : "" });
  const [accepted, setAccepted] = useState(false);
  const [channel, setChannel] = useState<"email" | "mobile" | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  const [showReferral, setShowReferral] = useState(typeof ref === "string" && ref.length > 0);
  const verification = useRef<SignupVerification | null>(null);
  const destination = useRef("");

  useEffect(() => {
    if (!sentAt) { setRemaining(0); return; }
    const update = () => setRemaining(Math.max(0, Math.ceil((sentAt + 30_000 - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [sentAt]);

  const email = form.email.trim().toLowerCase();
  const registration = () => RegisterSchema.safeParse({
    role: "candidate", name: form.name.trim(), email, mobile: form.mobile, password: form.password, locale: language,
    referral_code: form.referral.trim() || undefined,
  });
  const edit = (key: keyof typeof form) => (value: string) => {
    if (running.current) return;
    setError(null);
    setForm((previous) => ({ ...previous, [key]: key === "otp" ? value.replace(/\D/g, "").slice(0, 6) : value }));
  };

  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try { await action(); }
    catch (failure) { setError(accessProblem(failure)); }
    finally { running.current = false; setBusy(false); }
  }

  async function send(next: "email" | "mobile") {
    if (running.current) return;
    const input = registration();
    if (reset ? !z.string().email().safeParse(email).success : !accepted || !input.success || !LoginSchema.safeParse({ email, password: form.password }).success) {
      setError(access.invalid);
      return;
    }
    if (!reset && form.password !== form.confirmPassword) { setError(access.passwordsMismatch); return; }
    if (sentAt && Date.now() - sentAt < 30_000) { setError(access.codeLimit); return; }
    await run(async () => {
      if (next === "mobile" && !reset && input.success) {
        await requestApi("/api/auth/send-otp", sent, { method: "POST", body: { mobile: input.data.mobile, channel: "whatsapp" } });
      } else {
        await requestApi("/api/auth/send-email-otp", sent, { method: "POST", body: { email, purpose: reset ? "reset" : "signup" } });
      }
      destination.current = next === "mobile" && !reset && input.success ? input.data.mobile : email;
      verification.current = !reset && input.success ? { channel: next, destination: destination.current, registration: input.data, code: "" } : null;
      setChannel(next);
      setSentAt(Date.now());
      setRemaining(30);
      setForm((previous) => ({ ...previous, otp: "" }));
    });
  }

  async function finish() {
    if (running.current) return;
    if (!/^\d{6}$/.test(form.otp) || !channel) { setError(access.invalid); return; }
    if (reset && form.password !== form.confirmPassword) { setError(access.passwordsMismatch); return; }
    const recovery = ResetPasswordSchema.safeParse({ email: destination.current, otp: form.otp, password: form.password });
    if (reset ? !recovery.success : !accepted || !verification.current) { setError(access.invalid); return; }
    await run(async () => {
      if (reset && recovery.success) {
        await requestApi("/api/auth/reset-password", ok, { method: "POST", body: recovery.data });
      } else if (verification.current) {
        if (verification.current.code !== form.otp) { verification.current.code = form.otp; delete verification.current.proof; }
        await completeSignup(verification.current);
      }
      verification.current = null;
      destination.current = "";
      setForm(emptyForm);
      setSentAt(0);
      setReady(true);
    });
  }

  function signIn() {
    const id = parseJobId(job);
    router.dismissTo({ pathname: "/sign-in", params: id ? { job: String(id) } : {} });
  }

  function changeDetails() {
    verification.current = null;
    destination.current = "";
    setChannel(null);
    setError(null);
    setForm((previous) => ({ ...previous, otp: "" }));
  }

  function openPolicy(path: "/privacy" | "/terms") {
    void run(async () => { await WebBrowser.openBrowserAsync(`${httpBase(process.env.EXPO_PUBLIC_WEB_BASE_URL)}${path}`); });
  }

  if (ready) return <AccountPage>
    <AuthIntro title={reset ? access.resetDone : access.created} description={copy.signInHint} verified />
    <Action label={copy.signIn} onPress={signIn} icon="arrow-forward" />
  </AccountPage>;

  return <AccountPage>
    <AuthIntro title={channel ? access.verifyTitle : undefined}
      description={channel ? access.codeFor(destination.current) : reset ? access.resetDescription : access.createDescription} />
    <AuthSteps verifying={channel !== null} />
    <AuthForm>
      {!reset && !channel && <Field label={access.name} value={form.name} onChangeText={edit("name")} editable={!busy} autoComplete="name" maxLength={255} />}
      {!channel && <Field label={access.email} value={form.email} onChangeText={edit("email")} editable={!busy} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" maxLength={255} />}
      {!reset && !channel && <Field label={access.mobile} value={form.mobile} onChangeText={edit("mobile")} editable={!busy} keyboardType="phone-pad" autoComplete="tel" maxLength={20} />}
      {(reset ? channel !== null : channel === null) && <>
        <PasswordField label={copy.password} hint={access.passwordHint} value={form.password} onChangeText={edit("password")} editable={!busy} autoComplete="new-password" />
        <PasswordField label={access.confirmPassword} value={form.confirmPassword} onChangeText={edit("confirmPassword")} editable={!busy} autoComplete="new-password" />
      </>}
      {!reset && !channel && (showReferral ? <Field label={access.referral} value={form.referral} onChangeText={edit("referral")} editable={!busy} autoCapitalize="characters" autoCorrect={false} maxLength={32} /> : <Pressable accessibilityRole="button" accessibilityLabel={access.referral} accessibilityState={{ expanded: false, disabled: busy }} disabled={busy} onPress={() => setShowReferral(true)} style={styles.referralAction}><Icon name="add-circle-outline" size={20} tint={color.brandDark} /><Text style={styles.link}>{access.referralPrompt}</Text></Pressable>)}
      {!reset && !channel && <>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: accepted, disabled: busy }} disabled={busy} onPress={() => { setAccepted(!accepted); setError(null); }} style={styles.check}>
          <View style={[styles.checkbox, accepted && styles.checked]}>{accepted && <Icon name="checkmark" tint={color.onBrand} size={17} />}</View>
          <Text style={styles.consent}>{access.consent}</Text>
        </Pressable>
        <View style={styles.links}>{(["terms", "privacy"] as const).map((path) => <Pressable key={path} accessibilityRole="link" disabled={busy} onPress={() => openPolicy(`/${path}`)} style={styles.textAction}><Text style={styles.link}>{access[path]}</Text></Pressable>)}</View>
      </>}
      {channel && <Field label={access.otp} hint={verification.current?.proof ? access.codeVerified : undefined} value={form.otp} onChangeText={edit("otp")} editable={!busy && !verification.current?.proof} maxLength={8} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" returnKeyType="done" onSubmitEditing={() => void finish()} />}
      {error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
      {channel ? <>
        <Action label={reset ? access.savePassword : access.finish} busy={busy} onPress={() => void finish()} icon="arrow-forward" />
        <Action label={remaining > 0 ? access.resendIn(remaining) : access.resend} disabled={busy || remaining > 0} secondary onPress={() => void send(channel)} />
        {!reset && <Action label={channel === "mobile" ? access.useEmail : access.useWhatsapp} secondary disabled={busy || remaining > 0} onPress={() => void send(channel === "mobile" ? "email" : "mobile")} />}
        <Action label={access.change} secondary disabled={busy} onPress={changeDetails} />
      </> : <>
        {!reset && <Action label={access.whatsapp} busy={busy} disabled={remaining > 0} onPress={() => void send("mobile")} icon="logo-whatsapp" />}
        <Action label={remaining > 0 ? access.resendIn(remaining) : access.emailCode} busy={busy} disabled={remaining > 0} secondary={!reset} onPress={() => void send("email")} icon="mail-outline" />
      </>}
    </AuthForm>
    <View style={styles.existing}><Text style={styles.body}>{access.alreadyAccount}</Text><Pressable accessibilityRole="button" disabled={busy} onPress={signIn} style={styles.textAction}><Text style={styles.link}>{copy.signIn}</Text></Pressable></View>
  </AccountPage>;
}

const styles = StyleSheet.create({
  body: { color: color.subtle, fontSize: 15, lineHeight: 23 },
  links: { flexDirection: "row", flexWrap: "wrap", gap: 18 },
  check: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 12 },
  checkbox: { width: 24, height: 24, borderWidth: 1, borderColor: color.subtle, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  checked: { backgroundColor: color.brand, borderColor: color.brand },
  consent: { flex: 1, color: color.text, fontSize: 14, lineHeight: 23 },
  textAction: { minHeight: 48, justifyContent: "center" },
  referralAction: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 },
  link: { color: color.brandDark, fontSize: 14, lineHeight: 22, fontWeight: "600" },
  error: { color: color.error, backgroundColor: color.errorSurface, padding: 12, borderRadius: 10, fontSize: 14, lineHeight: 22 },
  existing: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: 8 },
});
