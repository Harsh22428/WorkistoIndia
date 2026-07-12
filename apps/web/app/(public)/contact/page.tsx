// Contact hub for employers, candidates, and support.
"use client";
import { useState } from "react";
import { Container, Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";

export default function Contact() {
  const [f, setF] = useState({ name: "", company: "", mobile: "", email: "", message: "" });

  return (
    <>
      <section className="relative overflow-hidden bg-white">
        <div className="absolute inset-0 bg-hero-glow" />
        <Container className="relative py-12 md:py-16">
          <Badge tone="brand">Contact Us</Badge>
          <h1 className="mt-4 font-display text-3xl font-bold md:text-4xl">Talk to the right team faster</h1>
          <p className="mt-3 max-w-2xl text-ink-600">
            Use this page for office contact details, partnership inquiries, hiring support, candidate support, and technical assistance.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              ["support@workistoindia.com", "mailto:support@workistoindia.com"],
              ["+91 95698 65556", "tel:+919569865556"],
              ["Mon-Sat, 9:30 AM to 6:30 PM", "#"],
            ].map(([label, href]) => (
              <a key={label} href={href} className="card-hover block text-sm font-medium text-ink-700">{label}</a>
            ))}
          </div>
        </Container>
      </section>

      <Section className="!pt-0">
        <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="space-y-4">
            {[
              { title: "Office address", body: "Add the official office address here once it is finalized." },
              { title: "Business hours", body: "Monday to Saturday, 9:30 AM to 6:30 PM." },
              { title: "Support channels", body: "Hiring support, candidate support, technical help, and account management." },
              { title: "Google map", body: "Optional map embed can be added here without changing the layout." },
            ].map((item) => (
              <div key={item.title} className="card-hover">
                <div className="font-display text-lg font-semibold text-ink-900">{item.title}</div>
                <p className="mt-2 text-sm text-ink-600">{item.body}</p>
              </div>
            ))}
          </div>
          <form className="card space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="field">
                <label className="label">Full name</label>
                <input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Your name" />
              </div>
              <div className="field">
                <label className="label">Company</label>
                <input className="input" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} placeholder="Company name" />
              </div>
            </div>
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
              <textarea className="textarea" rows={5} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="Hiring need, support issue, partnership, or account question" />
            </div>
            <Button type="button" className="w-full" rightIcon={<Icon.ArrowRight size={16} />}>Send inquiry</Button>
          </form>
        </div>
      </Section>

      <Section className="!pt-0" eyebrow="More help" title="Self-serve support">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { title: "FAQ", href: "/faq", body: "Quick answers for employers and candidates." },
            { title: "Help Center", href: "/help-center", body: "Guides for registration, account management, and technical help." },
            { title: "Policies", href: "/privacy", body: "Privacy, terms, and refund policy pages." },
          ].map((item) => (
            <a key={item.title} href={item.href} className="card-hover block">
              <div className="font-display text-lg font-semibold text-ink-900">{item.title}</div>
              <p className="mt-2 text-sm text-ink-600">{item.body}</p>
            </a>
          ))}
        </div>
      </Section>
    </>
  );
}
