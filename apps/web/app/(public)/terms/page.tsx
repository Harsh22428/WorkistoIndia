// Terms & Privacy Policy.
// NOTE: This is placeholder copy — the founder will replace the legal text in
// the codebase later. The "market conditions" clause (point 5) lives here.
import { Container, Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";

export const metadata = {
  title: "Terms & Privacy Policy — Workistoindia Staffing",
};

export default function Terms() {
  return (
    <>
      <section className="border-b border-ink-100 bg-white">
        <Container className="py-10">
          <Badge tone="brand">Legal</Badge>
          <h1 className="mt-4 font-display text-3xl font-bold md:text-4xl">Terms &amp; Privacy Policy</h1>
          <p className="mt-2 text-ink-600">Last updated: placeholder — final copy to be added.</p>
        </Container>
      </section>

      <Section>
        <div className="prose prose-sm max-w-3xl text-ink-700">
          <h2>1. Acceptance</h2>
          <p>
            By creating an account on Workistoindia Staffing you agree to these Terms and our Privacy
            Policy. This is placeholder content and will be replaced with the final legal text.
          </p>

          <h2>2. Candidate &amp; market opportunities</h2>
          <p>
            Candidate placements, job availability, interview calls and hiring outcomes
            <strong> depend on prevailing market conditions</strong> and employer demand. Workistoindia
            Staffing does not guarantee employment, a specific number of opportunities, or any
            particular hiring timeline. Plan features improve your visibility but do not guarantee a job.
          </p>

          <h2>3. Use of the platform</h2>
          <p>Placeholder — acceptable use, account responsibilities, and prohibited activities.</p>

          <h2>4. Payments &amp; plans</h2>
          <p>Placeholder — pricing, plan entitlements, credits, and refunds.</p>

          <h2>5. Privacy</h2>
          <p>Placeholder — what data we collect, how contact details are shared with employers, and your rights.</p>

          <h2>6. Contact</h2>
          <p>Questions? Email <a className="link" href="mailto:hi@workistoindia.com">hi@workistoindia.com</a>.</p>
        </div>
      </Section>
    </>
  );
}
