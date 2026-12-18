"use client";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { api, apiErrorMessage } from "@/lib/api";
import { supabase } from "@/lib/supabase";

type DeletionStatus = "queued" | "processing" | "completed";
const statusLabels: Record<DeletionStatus, string> = { queued: "Request received", processing: "Processing", completed: "Completed" };

export default function AccountDeletionPage() {
  const [receipt, setReceipt] = useState("");
  const [requestId, setRequestId] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [status, setStatus] = useState<DeletionStatus>();
  const [busy, setBusy] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try { await action(); }
    catch (failure) { setError(apiErrorMessage(failure)); }
    finally { setBusy(false); }
  }

  function requestCode() {
    void run(async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) { setSignIn(true); return; }
      await api("/api/candidate/account-deletion/send-code", { method: "POST" });
      setRequestId(crypto.randomUUID());
      setSent(true);
    });
  }

  function confirm() {
    void run(async () => {
      const response = await api<{ receipt: string; status: DeletionStatus }>("/api/candidate/account-deletion", {
        method: "POST", body: JSON.stringify({ otp: code, receipt: requestId, confirm: true }),
      }).catch(async (failure) => {
        const checked = await api<{ status: DeletionStatus }>("/api/auth/account-deletion/status", { method: "POST", body: JSON.stringify({ receipt: requestId }) }).catch(() => null);
        if (!checked) throw failure;
        return { receipt: requestId, status: checked.status };
      });
      setReceipt(response.receipt);
      setStatus(response.status);
      setCode("");
      setSent(false);
      await supabase.auth.signOut({ scope: "local" });
    });
  }

  return <section className="mx-auto max-w-2xl space-y-5 px-4 py-10">
    <h1 className="text-3xl font-semibold">Jobodaya account deletion</h1>
    <section className="card space-y-4">
      <h2 className="text-xl font-semibold">Request deletion</h2>
      <p className="text-sm text-ink-600">Sign in to your candidate account and confirm using a code sent to your account email. Your access on the app and website will be suspended while the request is processed.</p>
      {signIn ? <Button href="/login?next=/delete-account">Sign in to continue</Button> : sent ? (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); confirm(); }}>
          <label className="block"><span className="label">Email confirmation code</span>
            <input className="input" required value={code} onChange={(event) => setCode(event.target.value)} minLength={6} maxLength={6} pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code" />
          </label>
          <Button type="submit" loading={busy}>Confirm deletion request</Button>
        </form>
      ) : <Button onClick={requestCode} loading={busy}>Send confirmation code</Button>}
    </section>
    <form className="card space-y-4" onSubmit={(event) => {
      event.preventDefault();
      void run(async () => {
        const response = await api<{ status: DeletionStatus }>("/api/auth/account-deletion/status", { method: "POST", body: JSON.stringify({ receipt: receipt.trim() }) });
        setStatus(response.status);
      });
    }}>
      <h2 className="text-xl font-semibold">Check a request</h2>
      <label className="block"><span className="label">Reference number</span>
        <input className="input" value={receipt} onChange={(event) => { setReceipt(event.target.value); setStatus(undefined); }} maxLength={36} required />
      </label>
      <Button type="submit" variant="outline" loading={busy}>Check status</Button>
      {status && <p role="status" className="text-sm text-ink-700">{statusLabels[status]}</p>}
    </form>
    {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
    <div className="flex flex-wrap gap-4">
      <Link href="/privacy" className="link">Privacy policy</Link>
      <Link href="/contact" className="link">Get help with account deletion</Link>
    </div>
  </section>;
}
