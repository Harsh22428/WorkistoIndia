import { Container, Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";

const GUIDES = [
  { title: "Registration help", body: "How to create an account, verify details, and complete your profile." },
  { title: "Candidate support", body: "Help for applications, resume tools, recommendations, and notifications." },
  { title: "Employer support", body: "Guidance for posting roles, reviewing applicants, and managing hiring activity." },
  { title: "Technical assistance", body: "Browser, login, and form troubleshooting guidance." },
  { title: "Account management", body: "Update profile data, change contact details, or request account help." },
];

export const metadata = {
  title: "Help Center - WorkistoIndia",
};

export default function HelpCenterPage() {
  return (
    <>
      <section className="border-b border-ink-100 bg-white">
        <Container className="py-12 md:py-16">
          <Badge tone="brand">Support</Badge>
          <h1 className="mt-4 font-display text-3xl font-bold md:text-5xl">Help Center</h1>
          <p className="mt-3 max-w-3xl text-ink-600">Self-serve guidance for registration, candidate workflows, employer workflows, and account management.</p>
        </Container>
      </section>

      <Section>
        <div className="grid gap-4 md:grid-cols-2">
          {GUIDES.map((item) => (
            <div key={item.title} className="card-hover">
              <h2 className="font-display text-xl font-semibold text-ink-900">{item.title}</h2>
              <p className="mt-2 text-sm text-ink-600">{item.body}</p>
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}