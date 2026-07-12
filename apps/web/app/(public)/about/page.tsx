import { Container, Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";

export const metadata = {
  title: "About Us - WorkistoIndia",
};

export default function AboutPage() {
  return (
    <>
      <section className="border-b border-ink-100 bg-white">
        <Container className="py-12 md:py-16">
          <Badge tone="brand">About Us</Badge>
          <h1 className="mt-4 font-display text-3xl font-bold md:text-5xl">Company overview, vision, mission, and values</h1>
          <p className="mt-3 max-w-3xl text-ink-600">WorkistoIndia Staffing connects job seekers, employers, and recruitment partners through practical hiring services that reduce friction and improve match quality.</p>
        </Container>
      </section>

      <Section eyebrow="Company" title="Who we are">
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { title: "Company overview", body: "A staffing and recruitment platform focused on practical hiring for Indian businesses and candidates." },
            { title: "Vision", body: "To make hiring simpler, faster, and more dependable across roles, regions, and industries." },
            { title: "Mission", body: "To help employers fill roles efficiently and help candidates access better opportunities with clearer guidance." },
            { title: "Core values", body: "Integrity, responsiveness, quality screening, long-term thinking, and respect for every user." },
          ].map((item) => (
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