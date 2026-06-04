// Assisted Hiring "Contact Us" (employer) + ₹999 candidate assisted enquiry.
// Posts to /api/leads/assisted-hiring (public — no login required).
"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Container, Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

export default function Contact() {
  const sideParam = useSearchParams().get("side");
  const [side, setSide] = useState<"employer" | "candidate">(sideParam === "candidate" ? "candidate" : "employer");
  const [f, setF] = useState({ name: "", company: "", mobile: "", email: "", message: "" });

  const submit = useMutation({
    mutationFn: () => api("/api/leads/assisted-hiring", {
      method: "POST",
      body: JSON.stringify({
        side, name: f.name, company: f.company || undefined,
        mobile: f.mobile, email: f.email || undefined, message: f.message || undefined,
      }),
    }),
  });

  return (
    <>
      <section className="relative overflow-hidden bg-white">
        <div className="absolute inset-0 bg-hero-glow" />
        <Container className="relative py-12 md:py-16">
          <Badge tone="brand">Assisted Hiring</Badge>
          <h1 className="mt-4 font-display text-3xl font-bold md:text-4xl">Talk to our hiring team</h1>
          <p className="mt-3 max-w-2xl text-ink-600">
            Hustle-free hiring: we send you 3–5 hand-picked candidates per role, handle calling and interview scheduling — across blue-collar, white-collar and office jobs. Leave your details and we&apos;ll reach out.
          </p>
        </Container>
      </section>

      <Section className="!pt-0">
        <div className="mx-auto max-w-xl">
          {submit.isSuccess ? (
            <div className="card text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-success-50 text-success-600"><Icon.Check /></div>
              <h2 className="mt-4 font-display text-xl font-semibold">Thanks — we&apos;ve got your request</h2>
              <p className="mt-2 text-ink-600">Our team will contact you on <span className="font-semibold">{f.mobile}</span> shortly.</p>
              <Button href="/" variant="outline" className="mt-6">Back to home</Button>
            </div>
          ) : (
            <form className="card space-y-4" onSubmit={(e) => { e.preventDefault(); submit.mutate(); }}>
              <div className="field">
                <div className="label">I am a</div>
                <div className="flex gap-2">
                  {(["employer", "candidate"] as const).map((s) => (
                    <button key={s} type="button" onClick={() => setSide(s)} className={side === s ? "chip-active" : "chip"}>
                      {s === "employer" ? "Employer" : "Candidate"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label className="label">Full name</label>
                <input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Your name" />
              </div>
              {side === "employer" && (
                <div className="field">
                  <label className="label">Company</label>
                  <input className="input" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} placeholder="Company name" />
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field">
                  <label className="label">Mobile</label>
                  <input className="input" required value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} placeholder="+91 9xxxx xxxxx" />
                </div>
                <div className="field">
                  <label className="label">Email</label>
                  <input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="you@email.com" />
                </div>
              </div>
              <div className="field">
                <label className="label">How can we help?</label>
                <textarea className="textarea" rows={4} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="Roles, headcount, timeline…" />
              </div>
              {submit.isError && <div className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">Something went wrong. Please check your details and try again.</div>}
              <Button type="submit" className="w-full" loading={submit.isPending} rightIcon={<Icon.ArrowRight size={16} />}>Request a callback</Button>
            </form>
          )}
        </div>
      </Section>
    </>
  );
}
