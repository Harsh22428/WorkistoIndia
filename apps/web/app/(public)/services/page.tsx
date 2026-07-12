// Employer Services hub
import { Container, Section } from "@/components/ui/Section";
import { Icon } from "@/components/ui/Icon";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

const SERVICES = [
  {
    id: "permanent-hiring",
    icon: <Icon.Briefcase />,
    title: "Permanent hiring",
    body: "Hiring support for full-time roles where fit, stability, and long-term performance matter.",
    points: ["Service overview", "Recruitment process", "Benefits", "Industries supported"],
    cta: { label: "Hire permanent employees", href: "/contact" },
  },
  {
    id: "blue-collar-hiring",
    icon: <Icon.Users />,
    title: "Blue collar hiring",
    body: "Fast-moving recruitment for factory workers, machine operators, helpers, drivers, delivery executives, warehouse staff, security guards, housekeeping staff, and field executives.",
    points: ["Service overview", "Hiring process", "Benefits", "Bulk sourcing"],
    cta: { label: "Hire blue collar workforce", href: "/contact" },
  },
  {
    id: "industries",
    icon: <Icon.Globe />,
    title: "Industries we serve",
    body: "Manufacturing, automobile, FMCG, retail, IT, BPO, healthcare, logistics, hospitality, banking, construction, education, e-commerce, real estate, security services, and facility management.",
    points: ["Multi-industry hiring", "Role mapping", "Dedicated sourcing", "Flexible volumes"],
    cta: { label: "Discuss your hiring need", href: "/contact" },
  },
  {
    id: "why-choose-workistoindia",
    icon: <Icon.ShieldCheck />,
    title: "Why choose WorkistoIndia",
    body: "Experienced recruiters, verified candidate databases, faster hiring, quality screening, and long-term partnership support.",
    points: ["Experienced team", "Cost-effective hiring", "End-to-end support", "Quality screening"],
    cta: { label: "Start hiring", href: "/register?role=employer" },
  },
  {
    id: "hiring-coverage",
    icon: <Icon.MapPin />,
    title: "Hiring coverage",
    body: "City-wise local recruitment and PAN India hiring for multi-location, executive, remote, and bulk hiring needs.",
    points: ["Local hiring", "PAN India recruitment", "Faster joining", "Nationwide sourcing"],
    cta: { label: "Talk to hiring team", href: "/contact" },
  },
];

const FUTURE_TALENT = [
  { title: "WorkistoIndia staffing vacancies", body: "Candidates can submit profiles for future internal openings." },
  { title: "Other company vacancies", body: "Talent pool submissions for client-company opportunities." },
];

const PARTNERS = [
  { title: "ARC Partner", body: "Recruitment agencies that want to collaborate on hiring mandates." },
  { title: "BD Partner", body: "Business development partners who generate recruitment opportunities and client referrals." },
];

export default function Services() {
  return (
    <>
      <section className="relative overflow-hidden bg-white">
        <div className="absolute inset-0 bg-hero-glow" />
        <Container className="relative py-12 md:py-20">
          <div className="max-w-3xl">
            <Badge tone="brand">Employer Services</Badge>
            <h1 className="mt-4 font-display text-4xl font-bold md:text-5xl text-balance">
              Recruitment services designed to map every hiring need
            </h1>
            <p className="mt-4 text-base text-ink-600 md:text-lg">
              WorkistoIndia Staffing organizes hiring into clear services for employers, partners, and future talent submissions. The goal is faster hiring, better fit, and less confusion.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button href="#permanent-hiring" variant="primary">Explore services</Button>
              <Button href="/employers" variant="outline">Employer landing</Button>
            </div>
          </div>
        </Container>
      </section>

      <Section eyebrow="Core services" title="What employers can use right now">
        <div className="grid gap-4 lg:grid-cols-2">
          {SERVICES.map((service) => (
            <article key={service.id} id={service.id} className="card-hover scroll-mt-24">
              <div className="flex items-start gap-4">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700">{service.icon}</div>
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-semibold text-ink-900">{service.title}</h3>
                  <p className="mt-2 text-sm text-ink-600">{service.body}</p>
                </div>
              </div>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {service.points.map((point) => (
                  <li key={point} className="flex items-center gap-2 text-sm text-ink-700"><Icon.Check size={14} className="text-success-600" />{point}</li>
                ))}
              </ul>
              <div className="mt-5">
                <Button href={service.cta.href} variant="outline" rightIcon={<Icon.ArrowRight size={14} />}>{service.cta.label}</Button>
              </div>
            </article>
          ))}
        </div>
      </Section>

      <Section className="!pt-0" eyebrow="Current openings" title="Internal hiring status">
        <div className="rounded-3xl border border-ink-100 bg-ink-50 p-6 md:p-8">
          <div className="font-display text-lg font-semibold text-ink-900">Currently, WorkistoIndia Staffing has no internal hiring requirements.</div>
          <p className="mt-2 max-w-2xl text-sm text-ink-600">This section is ready to display vacancies in the future without changing the page structure.</p>
        </div>
      </Section>

      <Section className="!pt-0" eyebrow="Future talent pool" title="Collect profiles for later opportunities">
        <div className="grid gap-4 md:grid-cols-2">
          {FUTURE_TALENT.map((item) => (
            <div key={item.title} className="card-hover">
              <h3 className="font-display text-lg font-semibold text-ink-900">{item.title}</h3>
              <p className="mt-2 text-sm text-ink-600">{item.body}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section className="!pt-0" eyebrow="Partner program" title="Two ways to collaborate">
        <div className="grid gap-4 md:grid-cols-2">
          {PARTNERS.map((partner) => (
            <div key={partner.title} className="card-hover">
              <h3 className="font-display text-lg font-semibold text-ink-900">{partner.title}</h3>
              <p className="mt-2 text-sm text-ink-600">{partner.body}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button href="/contact" variant="outline" size="sm">Inquiry</Button>
                <Button href="/arc/register" variant="primary" size="sm">Register</Button>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section className="!pt-0">
        <div className="rounded-3xl border border-ink-100 bg-ink-50 p-8 text-center md:p-12">
          <h2 className="font-display text-2xl font-bold md:text-3xl">Need a route for a specific hiring problem?</h2>
          <p className="mx-auto mt-2 max-w-xl text-ink-600">Use the contact form to tell us the role, location, volume, and timeline. We will route you to the right team.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button href="/contact" variant="primary">Contact hiring team</Button>
            <Button href="/partner-program" variant="outline">Partner program</Button>
          </div>
        </div>
      </Section>
    </>
  );
}
