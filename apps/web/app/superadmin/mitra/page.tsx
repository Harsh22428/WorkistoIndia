"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { api, apiErrorMessage } from "@/lib/api";

type Review = { id: string; candidate_id: number; required_proofs: string[] };
type Award = { id: string; referral_id: string; payment_id: number | null; amount_paise: number; status: string; rate_card_version: string };
type AwardData = { awards: Award[]; rate_card: { version: string; effective_date: string; minimum_paise: number } | null };
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const input = { referral_id: "", payment_id: "", placement_id: "", salary: "" };

export default function MitraReview() {
  const cache = useQueryClient();
  const [form, setForm] = useState(input);
  const [payout, setPayout] = useState("");
  const [selected, setSelected] = useState<string>();
  const queue = useQuery({ queryKey: ["mitra-staff-review"], gcTime: 0, queryFn: () => api<{ enrollments: Review[] }>("/api/superadmin/mitra/review") });
  const ledger = useQuery({ queryKey: ["mitra-staff-awards"], gcTime: 0, queryFn: () => api<AwardData>("/api/superadmin/mitra/awards") });
  const review = useMutation({
    mutationFn: (body: { id: string; status: "verified" | "changes_requested" }) => api("/api/superadmin/mitra/review", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["mitra-staff-review"] }),
  });
  const download = useMutation({
    gcTime: 0,
    mutationFn: async (body: { enrollment_id: string; kind: string }) => {
      const signed = await api<{ url: string }>("/api/superadmin/mitra/documents/download", { method: "POST", body: JSON.stringify(body) });
      const url = new URL(signed.url);
      const origin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
      if (url.origin !== origin.origin || !url.pathname.startsWith("/storage/v1/object/sign/")) throw new Error("Download unavailable");
      const anchor = document.createElement("a");
      anchor.href = url.href;
      anchor.rel = "noreferrer";
      anchor.click();
    },
  });
  const refresh = () => cache.invalidateQueries({ queryKey: ["mitra-staff-awards"] });
  const create = useMutation({
    mutationFn: () => api("/api/superadmin/mitra/awards", { method: "POST", body: JSON.stringify({
      referral_id: form.referral_id.trim(), payment_id: Number(form.payment_id), placement_id: form.placement_id ? Number(form.placement_id) : undefined,
      salary_paise: form.salary ? Math.round(Number(form.salary) * 100) : undefined,
    }) }),
    onSuccess: () => { setForm(input); return refresh(); },
  });
  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api(`/api/superadmin/mitra/awards/${id}`, { method: "PUT", body: JSON.stringify({ status, payout_reference: status === "paid" ? payout.trim() : undefined }) }),
    onSuccess: () => { setSelected(undefined); setPayout(""); return refresh(); },
  });
  const error = queue.error ?? download.error ?? review.error ?? ledger.error ?? create.error ?? move.error;

  return <div className="space-y-4">
    {error && <p role="alert" className="text-sm text-danger-600">{apiErrorMessage(error)}</p>}
    <Card>
      <CardHeader title="Mitra enrollment review" />
      {queue.isPending && <p role="status">Loading submitted enrollments…</p>}
      {queue.data?.enrollments.length === 0 && <p>No submitted enrollments.</p>}
      {queue.data?.enrollments.map((item) => <article key={item.id} className="space-y-3 border-t border-ink-100 py-3">
        <h2 className="font-semibold">Candidate {item.candidate_id}</h2>
        <div className="flex flex-wrap gap-2">{item.required_proofs.map((kind) => <Button size="sm" variant="outline" key={kind} disabled={download.isPending} onClick={() => download.mutate({ enrollment_id: item.id, kind })}>Download {kind} proof</Button>)}</div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={review.isPending} onClick={() => review.mutate({ id: item.id, status: "verified" })}>Verify enrollment</Button>
          <Button size="sm" variant="outline" disabled={review.isPending} onClick={() => review.mutate({ id: item.id, status: "changes_requested" })}>Request new documents</Button>
        </div>
      </article>)}
    </Card>
    <Card>
      <CardHeader title="Mitra commissions" />
      {ledger.isPending && <p role="status">Loading commissions…</p>}
      {ledger.data && !ledger.data.rate_card && <p>Configure the approved rate card and minimum payout to record or update commissions.</p>}
      {ledger.data?.rate_card && <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); if (!create.isPending) create.mutate(); }}>
        <label><span className="label">Referral ID</span><input className="input" value={form.referral_id} onChange={(event) => setForm({ ...form, referral_id: event.target.value })} maxLength={36} required /></label>
        <label><span className="label">Verified payment ID</span><input className="input" type="number" min={1} value={form.payment_id} onChange={(event) => setForm({ ...form, payment_id: event.target.value })} required /></label>
        <label><span className="label">Hired application ID for placement</span><input className="input" type="number" min={1} value={form.placement_id} onChange={(event) => setForm({ ...form, placement_id: event.target.value })} /></label>
        <label><span className="label">Confirmed monthly placement salary (₹)</span><input className="input" type="number" min={0.01} step={0.01} value={form.salary} onChange={(event) => setForm({ ...form, salary: event.target.value })} /></label>
        <Button type="submit" loading={create.isPending}>Verify commission</Button>
      </form>}
      <ul className="mt-4 divide-y divide-ink-100">{ledger.data?.awards.map((item) => <li key={item.id} className="space-y-2 py-3">
        <p className="font-semibold">{currency.format(item.amount_paise / 100)} · {item.status.replaceAll("_", " ")}</p>
        <p className="break-words text-sm text-ink-600">Referral {item.referral_id} · Payment {item.payment_id ?? "–"} · Rate card {item.rate_card_version}</p>
        {ledger.data?.rate_card && !["paid", "cancelled"].includes(item.status) && <div className="flex flex-wrap gap-2">
          {item.status === "verified" && <Button size="sm" variant="outline" disabled={move.isPending} onClick={() => move.mutate({ id: item.id, status: "payable" })}>Mark payable</Button>}
          {item.status === "on_hold" ? <Button size="sm" variant="outline" disabled={move.isPending} onClick={() => move.mutate({ id: item.id, status: "verified" })}>Release hold</Button> : <Button size="sm" variant="outline" disabled={move.isPending} onClick={() => move.mutate({ id: item.id, status: "on_hold" })}>Place on hold</Button>}
          <Button size="sm" variant="ghost" disabled={move.isPending} onClick={() => { if (window.confirm("Cancel this commission?")) move.mutate({ id: item.id, status: "cancelled" }); }}>Cancel commission</Button>
          {item.status === "payable" && <Button size="sm" variant="outline" onClick={() => { setSelected(item.id); setPayout(""); }}>Record settled payout</Button>}
        </div>}
        {selected === item.id && <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); if (!move.isPending) move.mutate({ id: item.id, status: "paid" }); }}>
          <label><span className="label">Payout confirmation reference for the payable batch</span><input className="input" value={payout} onChange={(event) => setPayout(event.target.value)} minLength={4} maxLength={80} pattern="[a-zA-Z0-9_-]+" required /></label>
          <Button type="submit" size="sm" loading={move.isPending}>Record payout</Button>
        </form>}
      </li>)}</ul>
    </Card>
  </div>;
}
