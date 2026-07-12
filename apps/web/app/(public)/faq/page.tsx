import { Container, Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";

const FAQS = [
  { q: "Is registration free for candidates?", a: "Yes. Candidates can register and browse opportunities without paying a fee." },
  { q: "Do employers get support for bulk hiring?", a: "Yes. The services structure includes city-based recruitment and PAN India hiring support." },
  { q: "Can I submit my profile for future openings?", a: "Yes. The future talent pool supports internal vacancies and client-company opportunities." },
  { q: "What if I need help with my account?", a: "Use the Help Center or Contact page for registration, technical, and account management help." },
];

export const metadata = {
  title: "FAQ - WorkistoIndia",
};

export default function FAQPage() {
  return (
    <>
      <section className="border-b border-ink-100 bg-white">
        <Container className="py-12 md:py-16">
          <Badge tone="brand">Support</Badge>
          <h1 className="mt-4 font-display text-3xl font-bold md:text-5xl">Frequently asked questions</h1>
          <p className="mt-3 max-w-3xl text-ink-600">Short answers for the most common questions from employers and candidates.</p>
        </Container>
      </section>

      <Section>
        <div className="grid gap-4">
          {FAQS.map((item) => (
            <details key={item.q} className="card-hover">
              <summary className="cursor-pointer font-display text-lg font-semibold text-ink-900">{item.q}</summary>
              <p className="mt-3 text-sm text-ink-600">{item.a}</p>
            </details>
          ))}
        </div>
      </Section>
    </>
  );
}