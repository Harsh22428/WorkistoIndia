// Candidate Safety Center — anti-fraud guidance for job seekers.
// Linked from the homepage trust bar, register page, job detail page, and footer.
import Link from "next/link";
import { Container, Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import { Icon } from "@/components/ui/Icon";
import { BrandName } from "@/components/ui/BrandName";

export const metadata = {
  title: "Candidate Safety Center — Workistoindia",
  description:
    "How to spot and avoid job scams. Workistoindia never asks candidates to pay for a job. Report suspicious jobs here.",
};

const AVOID = [
  "Never pay an advance fee, registration fee, or “processing” charge to get a job.",
  "Never pay a security deposit — no genuine employer asks for one before joining.",
  "Don’t share documents (Aadhaar, PAN, bank details) until you’ve verified the employer.",
  "Never make a payment to a personal bank account, UPI ID, or wallet.",
];

const RED_FLAGS = [
  "Salary that looks too high for the role or experience.",
  "Immediate joining or an offer without any interview.",
  "Asking for payment into a personal account or UPI.",
  "Pressure to pay or share documents “right now”.",
  "Vague company details or no verifiable contact.",
];

export default function SafetyCenter() {
  return (
    <>
      {/* Hero */}
      <section className="border-b border-ink-100 bg-white">
        <Container className="py-10 md:py-14">
          <Badge tone="brand" icon={<Icon.ShieldCheck size={12} />}>Candidate Safety First</Badge>
          <h1 className="mt-4 font-display text-3xl font-bold md:text-4xl">Candidate Safety Center</h1>
          <p className="mt-3 max-w-2xl text-ink-600">
            Your safety comes first. <span className="font-semibold text-ink-800"><BrandName /> never guarantees
            jobs and never asks candidates to pay for a job.</span> Applying is always free. If anyone asks you
            for money for an interview, offer, or joining — it’s a scam. Report it immediately.
          </p>
          <div className="mt-6 rounded-2xl border-2 border-danger-100 bg-danger-50 p-4 text-sm text-danger-700">
            <strong>🛡️ Never pay money for a job.</strong> No interview fee, no offer fee, no joining fee.
            If anyone demands payment, stop and report the job.
          </div>
        </Container>
      </section>

      {/* How to avoid fake jobs */}
      <Section eyebrow="Stay safe" title="How to avoid fake jobs">
        <ul className="grid gap-3 sm:grid-cols-2">
          {AVOID.map((t) => (
            <li key={t} className="card flex items-start gap-3">
              <Icon.ShieldCheck className="mt-0.5 shrink-0 text-success-600" size={20} />
              <span className="text-sm text-ink-700">{t}</span>
            </li>
          ))}
        </ul>
      </Section>

      {/* Red flags */}
      <Section className="!pt-0" eyebrow="Watch out" title="Red flags to watch for">
        <ul className="grid gap-3 sm:grid-cols-2">
          {RED_FLAGS.map((t) => (
            <li key={t} className="card flex items-start gap-3 border-danger-100">
              <span className="mt-0.5 shrink-0 text-lg leading-none">🚩</span>
              <span className="text-sm text-ink-700">{t}</span>
            </li>
          ))}
        </ul>
      </Section>

      {/* Report fraud */}
      <Section className="!pt-0">
        <div className="card flex flex-col items-start gap-4 bg-brand-50/60 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <Icon.ShieldCheck className="mt-0.5 shrink-0 text-brand-700" size={24} />
            <div>
              <h3 className="font-display text-lg font-semibold text-ink-900">Spotted a suspicious job?</h3>
              <p className="mt-1 text-sm text-ink-600">
                Report it and our team will review it. You can also email{" "}
                <a className="link font-semibold" href="mailto:report@workistoindia.com">report@workistoindia.com</a>.
              </p>
            </div>
          </div>
          <Link href="/jobs" className="btn-primary shrink-0">
            🚩 Browse &amp; report jobs
          </Link>
        </div>
      </Section>
    </>
  );
}
