"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { api, apiForm } from "@/lib/api";
import { supabase } from "@/lib/supabase";

type Proof = "identity" | "address" | "student";
type RateCard = { version: string; effective_date: string; minimum_paise: number };
type Enrollment = { id: string; status: "draft" | "submitted" | "verified" | "changes_requested"; required_proofs: Proof[]; documents: Proof[] };
type Program = {
  eligible: boolean; score: number; intake_available: boolean; enrollment: Enrollment | null; rate_card: RateCard | null;
  account: { name: string; email: string | null; mobile: string | null; email_verified: boolean; mobile_verified: boolean };
};
type Earnings = { referral_code: string; has_more: boolean; rate_card: RateCard | null; totals: { status: string; amount_paise: number }[]; referrals: { id: string; kind: string; status: string }[] };
const proofLabels: Record<Proof, string> = { identity: "Approved identity proof", address: "Approved address proof", student: "Approved student ID" };
const states: Record<string, string> = { pending: "Pending", verified: "Verified", payable: "Payable", paid: "Paid", on_hold: "On hold", cancelled: "Cancelled" };
const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

function errorText(error: unknown) {
  const code = error instanceof Error ? error.message : "";
  if (code === "mitra_profile_incomplete") return "Complete at least 80% of your Jobodaya profile.";
  if (code === "verified_mitra_contacts_required") return "Verify your email and mobile number before starting enrollment.";
  if (code === "mitra_invalid_document") return "Choose a PDF, JPEG or PNG file under 3 MB.";
  if (code === "mitra_documents_required") return "Upload each requested document before submitting.";
  if (code === "otp_invalid" || code === "otp_not_found" || code === "otp_expired") return "Check the code or request a new one.";
  if (code === "mitra_unavailable" || code === "mitra_intake_unavailable") return "Mitra enrollment is currently unavailable.";
  return "This action could not be completed. Please try again.";
}

export default function MitraEnrollmentPage() {
  const cache = useQueryClient();
  const [page, setPage] = useState(1);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [files, setFiles] = useState<Partial<Record<Proof, File>>>({});
  const account = useQuery({
    queryKey: ["mitra-browser-account"], gcTime: 0, retry: false,
    queryFn: async () => (await supabase.auth.getSession()).data.session?.user.id ?? null,
  });
  const key = ["mitra-enrollment", account.data] as const;
  const program = useQuery({ queryKey: key, gcTime: 0, enabled: !!account.data, retry: false, queryFn: () => api<Program>("/api/mitra/enrollment") });
  const profile = program.data;
  const enrollment = profile?.enrollment;
  const earnings = useQuery({ queryKey: ["mitra-earnings", account.data, page], gcTime: 0, enabled: enrollment?.status === "verified", queryFn: () => api<Earnings>(`/api/mitra/earnings?page=${page}`) });
  const refresh = () => cache.invalidateQueries({ queryKey: key });
  const start = useMutation({ mutationFn: () => api("/api/mitra/enrollment", { method: "POST" }), onSuccess: refresh });
  const submit = useMutation({ mutationFn: () => api("/api/mitra/enrollment/submit", { method: "POST" }), onSuccess: refresh });
  const upload = useMutation({
    mutationFn: (kind: Proof) => {
      const file = files[kind];
      if (!file || file.size > 3 * 1024 * 1024) throw new Error("mitra_invalid_document");
      const form = new FormData();
      form.set("file", file);
      return apiForm(`/api/mitra/documents/${kind}`, form);
    },
    onSuccess: (_, kind) => { setFiles((previous) => ({ ...previous, [kind]: undefined })); return refresh(); },
  });
  const emailVerification = useMutation({
    mutationFn: (verify: boolean) => api(verify ? "/api/auth/verify-email-otp" : "/api/auth/send-email-otp", {
      method: "POST", body: JSON.stringify({ email: profile?.account.email, ...(verify ? { otp: code } : { purpose: "signup" }) }),
    }),
    onSuccess: (_, verify) => { if (verify) { setCode(""); setSent(false); return refresh(); } setSent(true); },
  });
  const error = program.error ?? start.error ?? upload.error ?? submit.error ?? emailVerification.error ?? earnings.error;

  return <section className="mx-auto max-w-3xl space-y-5 px-4 py-10">
    <h1 className="text-3xl font-semibold">Jobodaya Mitra</h1>
    {(account.isPending || !!account.data && program.isPending) && <p role="status">Checking your account…</p>}
    {account.data === null && <Button href="/login?next=/mitra/enrollment">Sign in with your candidate account</Button>}
    {error && <p role="alert" className="text-sm text-danger-600">{errorText(error)}</p>}
    {profile && !profile.eligible && !enrollment && <div className="card space-y-3"><p>Your profile is {profile.score}% complete. Reach 80% to enroll.</p><Button href="/candidate/profile">Complete profile</Button></div>}
    {profile && profile.eligible && !enrollment && <div className="card space-y-4">
      <h2 className="text-lg font-semibold">Your account</h2>
      <p>{profile.account.name}</p>
      <p className="break-words text-sm">{profile.account.email} · {profile.account.email_verified ? "Verified" : "Verification required"}</p>
      <p className="text-sm">{profile.account.mobile ?? "Mobile number"} · {profile.account.mobile_verified ? "Verified" : "Verification required"}</p>
      {!profile.intake_available ? <p>Enrollment is currently closed.</p> : <>
        {!profile.account.mobile_verified && <Button href="/verify-phone?next=/mitra/enrollment" variant="outline">Verify mobile</Button>}
        {!profile.account.email_verified && profile.account.email && <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); emailVerification.mutate(sent); }}>
          {sent && <label className="block"><span className="label">Email code</span><input className="input" value={code} onChange={(event) => setCode(event.target.value)} autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} required /></label>}
          <Button type="submit" variant="outline" loading={emailVerification.isPending}>{sent ? "Verify email code" : "Send email code"}</Button>
          {sent && <Button type="button" variant="ghost" loading={emailVerification.isPending} onClick={() => emailVerification.mutate(false)}>Resend code</Button>}
        </form>}
        {profile.account.email_verified && profile.account.mobile_verified && <Button loading={start.isPending} onClick={() => start.mutate()}>Start enrollment</Button>}
      </>}
    </div>}
    {enrollment && ["draft", "changes_requested"].includes(enrollment.status) && <section className="card space-y-4">
      <h2 className="text-lg font-semibold">Identity verification</h2>
      {enrollment.status === "changes_requested" && <p role="status">The reviewer requested updated documents. Replace the requested proofs and submit again.</p>}
      {!profile?.eligible || !profile.intake_available ? <p>Complete your profile and check enrollment availability before submitting documents.</p> : <>
        <p className="text-sm text-ink-600">Upload the requested proofs as PDF, JPG or PNG files, up to 3 MB each. Authorized reviewers use them to verify your enrollment. <Link href="/privacy" className="link">Privacy policy</Link></p>
        {enrollment.required_proofs.map((kind) => <form key={kind} className="space-y-2" onSubmit={(event) => { event.preventDefault(); if (!upload.isPending) upload.mutate(kind); }}>
          <label className="block"><span className="label">{proofLabels[kind]}{enrollment.documents.includes(kind) ? " · Uploaded" : ""}</span><input className="input" type="file" required accept="application/pdf,image/jpeg,image/png" onChange={(event) => setFiles((previous) => ({ ...previous, [kind]: event.target.files?.[0] }))} /></label>
          <Button type="submit" size="sm" variant="outline" disabled={!files[kind]} loading={upload.isPending && upload.variables === kind}>{enrollment.documents.includes(kind) ? "Replace document" : "Upload document"}</Button>
        </form>)}
        <Button disabled={upload.isPending || !enrollment.required_proofs.every((kind) => enrollment.documents.includes(kind))} loading={submit.isPending} onClick={() => submit.mutate()}>Submit for verification</Button>
      </>}
    </section>}
    {enrollment?.status === "submitted" && <div className="card" role="status">Enrollment submitted. Your dashboard opens after your documents are verified.</div>}
    {enrollment?.status === "verified" && earnings.isPending && <p role="status">Loading earnings…</p>}
    {earnings.data && <>
      <section className="card space-y-3">
        <h2 className="text-lg font-semibold">Earnings</h2>
        {earnings.data.rate_card && <p className="text-sm text-ink-600">Rate card {earnings.data.rate_card.version}, effective {earnings.data.rate_card.effective_date}. Minimum payout {rupees.format(earnings.data.rate_card.minimum_paise / 100)}.</p>}
        {earnings.data.totals.length ? <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">{earnings.data.totals.map((total) => <div key={total.status}><dt className="text-sm">{states[total.status]}</dt><dd className="font-semibold">{rupees.format(total.amount_paise / 100)}</dd></div>)}</dl> : <p>No qualifying earnings yet.</p>}
      </section>
      <section className="card space-y-3">
        <h2 className="text-lg font-semibold">Referrals</h2>
        <p className="break-words font-mono text-sm">{earnings.data.referral_code}</p>
        <div className="flex flex-wrap gap-2">
          {([ ["Candidate", "/ref/candidate"], ["Employer", "/register?role=employer"] ] as const).map(([label, destination]) => <Button key={label} variant="outline" onClick={async () => {
            const link = new URL(destination, window.location.origin);
            link.searchParams.set("ref", earnings.data.referral_code);
            await navigator.clipboard.writeText(link.href);
          }}>Copy {label.toLowerCase()} referral link</Button>)}
        </div>
        <ul className="divide-y divide-ink-100">{earnings.data.referrals.map((item) => <li key={item.id} className="break-words py-2 text-sm"><span className="font-semibold">{item.kind === "candidate" ? "Candidate" : "Employer"}</span> {item.id} · {states[item.status]}</li>)}</ul>
        {(page > 1 || earnings.data.has_more) && <div className="flex gap-2"><Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" variant="outline" disabled={!earnings.data.has_more} onClick={() => setPage(page + 1)}>Next</Button></div>}
      </section>
    </>}
  </section>;
}
