import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import * as WebBrowser from "expo-web-browser";
import { useRef, useState } from "react";
import { Alert } from "react-native";
import { AccountPage, AccountPanel } from "../src/account-ui";
import { httpBase } from "../src/api";
import { ok } from "../src/candidate-data";
import { useProfileCopy } from "../src/profile-copy";
import { resumeQuery, resumeUploaded } from "../src/profile-data";
import { useSession } from "../src/session";
import { Action, Notice } from "../src/ui";

export default function ResumeScreen() {
  const { state } = useSession();
  return <AccountPage>{state.status === "candidate" ? <Resume key={state.account.id} accountId={state.account.id} /> : <AccountPanel />}</AccountPage>;
}

function Resume({ accountId }: { accountId: number }) {
  const { candidateRequest } = useSession();
  const { copy, profile, text, problem } = useProfileCopy();
  const cache = useQueryClient();
  const options = resumeQuery(accountId, candidateRequest);
  const result = useQuery(options);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);

  async function refresh() {
    await Promise.all([
      cache.invalidateQueries({ queryKey: options.queryKey }),
      cache.invalidateQueries({ queryKey: ["candidate", accountId, "resume-analysis"] }),
      cache.invalidateQueries({ queryKey: ["candidate", accountId, "profile"] }),
      cache.invalidateQueries({ queryKey: ["candidate", accountId, "mitra"] }),
    ]);
  }

  async function execute(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try { await action(); }
    catch (failure) { setError(problem(failure)); }
    finally { running.current = false; setBusy(false); }
  }

  async function choose() {
    const item = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: false });
    if (item.canceled) return;
    const [asset] = item.assets;
    if (!asset || (asset.mimeType && asset.mimeType !== "application/pdf") || (asset.size ?? 0) > 10 * 1024 * 1024) {
      setError(profile.pdfLimit);
      return;
    }
    const body = new FormData();
    body.append("file", { uri: asset.uri, name: asset.name, type: "application/pdf" } as unknown as Blob);
    await candidateRequest(accountId, "/api/candidate/resume-upload", resumeUploaded, { method: "POST", body, timeoutMs: 90_000 });
    await refresh();
  }

  async function open() {
    const current = await cache.fetchQuery({ ...options, staleTime: 0 });
    const url = current.resume?.resume_file;
    const storage = new URL(httpBase(process.env.EXPO_PUBLIC_SUPABASE_URL));
    if (!url || new URL(url).origin !== storage.origin || !new URL(url).pathname.startsWith("/storage/v1/object/sign/")) {
      setError(profile.resumeError);
      return;
    }
    await WebBrowser.openBrowserAsync(url);
  }

  function remove() {
    Alert.alert(profile.removeConfirm, undefined, [
      { text: copy.cancel, style: "cancel" },
      { text: profile.remove, style: "destructive", onPress: () => void execute(async () => {
        await candidateRequest(accountId, "/api/candidate/resume", ok, { method: "DELETE" });
        await refresh();
      }) },
    ]);
  }

  if (result.isPending) return <Notice title={copy.loading} />;
  if (!result.data) return <Notice title={copy.failed} description={problem(result.error)}><Action label={text.retry} onPress={() => void result.refetch()} /></Notice>;
  return (
    <>
      <Notice title={result.data.resume ? profile.resumeReady : profile.resumeMissing} description={error ?? profile.pdfLimit} />
      <Action label={result.data.resume ? profile.replace : profile.upload} busy={busy} onPress={() => void execute(choose)} />
      {result.data.resume && !busy && (
        <>
          <Action label={profile.view} onPress={() => void execute(open)} secondary />
          <Action label={profile.remove} onPress={remove} secondary />
        </>
      )}
    </>
  );
}
