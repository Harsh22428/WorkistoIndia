// Screen 28 — Add Employer Lead
"use client";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useState } from "react";

const INDUSTRIES = ["IT", "Retail", "Manufacturing", "Healthcare", "BFSI", "Education", "Logistics", "Hospitality", "Other"];

type Form = {
  company_name: string;
  hr_name: string;
  mobile: string;
  email: string;
  industry: string;
  location: string;
  expected_hires: string;
  notes: string;
};
const EMPTY: Form = { company_name: "", hr_name: "", mobile: "", email: "", industry: "", location: "", expected_hires: "", notes: "" };

export default function AddEmp() {
  const [f, setF] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});

  const go = useMutation({
    mutationFn: () => api("/api/partner/add-employer-lead", {
      method: "POST",
      body: JSON.stringify({
        company_name: f.company_name.trim(),
        hr_name: f.hr_name.trim(),
        mobile: f.mobile.trim(),
        industry: f.industry || undefined,
        location: f.location || undefined,
      }),
    }),
    onSuccess: () => setF(EMPTY),
  });

  function validate(): boolean {
    const e: Partial<Record<keyof Form, string>> = {};
    if (!f.company_name.trim()) e.company_name = "Required";
    if (!f.hr_name.trim()) e.hr_name = "Required";
    if (!f.mobile.trim()) e.mobile = "Required";
    else if (!/^\+?\d{10,13}$/.test(f.mobile.trim())) e.mobile = "Enter 10–13 digit number";
    if (f.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) e.email = "Invalid email";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function onSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!validate()) return;
    go.mutate();
  }

  return (
    <form className="card max-w-xl space-y-3" onSubmit={onSubmit}>
      <h1 className="text-xl font-bold">Add Employer Lead</h1>
      <p className="text-sm text-gray-600">Submit an employer contact you brought on board. Commission is credited after the employer is verified and activated.</p>

      <Field label="Company name" err={errors.company_name}>
        <input className="input" value={f.company_name} onChange={(e) => setF({ ...f, company_name: e.target.value })} />
      </Field>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label="HR / contact name" err={errors.hr_name}>
          <input className="input" value={f.hr_name} onChange={(e) => setF({ ...f, hr_name: e.target.value })} />
        </Field>
        <Field label="Mobile" err={errors.mobile}>
          <input className="input" placeholder="+91…" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} />
        </Field>
        <Field label="Email (optional)" err={errors.email}>
          <input className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field label="Industry">
          <select className="input" value={f.industry} onChange={(e) => setF({ ...f, industry: e.target.value })}>
            <option value="">—</option>
            {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
        </Field>
        <Field label="Location">
          <input className="input" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />
        </Field>
        <Field label="Expected hires (optional)">
          <input className="input" type="number" min={0} value={f.expected_hires} onChange={(e) => setF({ ...f, expected_hires: e.target.value })} />
        </Field>
      </div>

      <Field label="Notes">
        <textarea className="input" rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      </Field>

      <button className="btn-primary" disabled={go.isPending}>
        {go.isPending ? "Submitting…" : "Submit lead"}
      </button>

      {go.isSuccess && <div className="text-sm text-green-700">Lead submitted — admin will review.</div>}
      {go.isError && <div className="text-sm text-red-600">Submission failed. Check the fields and try again.</div>}
    </form>
  );
}

function Field({ label, err, children }: { label: string; err?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="label">{label}</div>
      {children}
      {err && <div className="text-xs text-red-600">{err}</div>}
    </label>
  );
}
