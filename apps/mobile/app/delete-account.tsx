import { randomUUID } from "expo-crypto";
import * as WebBrowser from "expo-web-browser";
import { useRef, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { z } from "zod";
import { AccountPage, AccountPanel } from "../src/account-ui";
import { useAccessCopy } from "../src/access-copy";
import { httpBase, requestApi } from "../src/api";
import { useSession } from "../src/session";
import { Action, Field, Notice, color } from "../src/ui";

const status = z.object({ status: z.enum(["queued", "processing", "completed"]) });
const result = status.extend({ receipt: z.string().uuid(), receipt_sent: z.boolean() });

export default function DeleteAccountScreen() {
  const { state } = useSession();
  return <AccountPage>{state.status === "candidate" ? <DeletionForm key={state.account.id} accountId={state.account.id} /> : <AccountPanel />}</AccountPage>;
}

function DeletionForm({ accountId }: { accountId: number }) {
  const { candidateRequest, signOut } = useSession();
  const { access, accessProblem, language } = useAccessCopy();
  const hindi = language === "hi";
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [confirmed, setConfirmed] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const running = useRef(false);
  const receipt = useRef<string | undefined>(undefined);
  const sentAt = useRef(0);

  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(undefined);
    try { await action(); }
    catch (failure) { setError(accessProblem(failure)); }
    finally { setBusy(false); running.current = false; }
  }

  function sendCode() {
    if (Date.now() - sentAt.current < 30_000) { setError(access.codeLimit); return; }
    void run(async () => {
      await candidateRequest(accountId, "/api/candidate/account-deletion/send-code", z.object({ sent: z.literal(true) }), { method: "POST" });
      sentAt.current = Date.now();
      setSent(true);
      setOtp("");
    });
  }

  function confirm() {
    if (!/^\d{6}$/.test(otp)) { setError(access.wrongCode); return; }
    void run(async () => {
      receipt.current ??= randomUUID();
      const reference = receipt.current;
      try {
        const data = await candidateRequest(accountId, "/api/candidate/account-deletion", result, { method: "POST", body: { otp, receipt: reference, confirm: true } });
        setConfirmed(data.receipt);
      } catch (failure) {
        // The request may have committed before the connection dropped.
        await requestApi("/api/auth/account-deletion/status", status, { method: "POST", body: { receipt: reference } })
          .then(() => setConfirmed(reference), () => { throw failure; });
      }
      setOtp("");
    });
  }

  function openStatusPage() {
    void run(async () => { await WebBrowser.openBrowserAsync(`${httpBase(process.env.EXPO_PUBLIC_WEB_BASE_URL)}/delete-account`); });
  }

  if (confirmed) return <Notice title={hindi ? "अनुरोध मिल गया" : "Deletion request received"} description={hindi ? "स्थिति देखने के लिए यह संदर्भ संख्या रखें।" : "Keep this reference to check your request status."}>
    <Text selectable style={styles.text}>{confirmed}</Text>
    <Action label={hindi ? "स्थिति देखें" : "Check status"} secondary busy={busy} onPress={openStatusPage} />
    <Action label={hindi ? "साइन आउट करें" : "Sign out"} secondary onPress={() => void signOut()} />
    {error && <Text accessibilityLiveRegion="polite" style={styles.text}>{error}</Text>}
  </Notice>;

  return <>
    <Notice title={hindi ? "खाता हटाने का अनुरोध" : "Request account deletion"}
      description={hindi ? "अनुरोध भेजने के बाद ऐप और वेबसाइट पर आपका खाता निलंबित रहेगा। पुष्टि के लिए आपके ईमेल पर एक कोड भेजा जाएगा।" : "Submitting a request suspends access to your account on the app and website while it is processed. A confirmation code will be sent to your account email."} />
    {sent && <Field label={access.otp} value={otp} onChangeText={setOtp} keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} editable={!busy} />}
    {error && <Text accessibilityLiveRegion="polite" style={styles.text}>{error}</Text>}
    <Action label={sent ? (hindi ? "पुष्टि करें और अनुरोध भेजें" : "Confirm deletion request") : access.emailCode} busy={busy} onPress={sent ? confirm : sendCode} />
    {sent && !busy && <Action label={access.resend} secondary onPress={sendCode} />}
  </>;
}

const styles = StyleSheet.create({ text: { fontSize: 15, color: color.text } });
