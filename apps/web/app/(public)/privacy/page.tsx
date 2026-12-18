// Privacy Policy — Jobodaya.
import { Section } from "@/components/ui/Section";
import { LegalHeader, LegalSection } from "@/components/ui/Legal";
import Link from "next/link";

export const metadata = {
  title: "Privacy Policy - Jobodaya",
};

export default function PrivacyPage() {
  return (
    <>
      <LegalHeader title="Privacy Policy">
        How we collect, use, and protect information from employers and candidates. See also our{" "}
        <Link href="/terms" className="link">Terms &amp; Conditions</Link> and{" "}
        <Link href="/refund" className="link">Refund Policy</Link>.
      </LegalHeader>

      <Section>
        <div className="mx-auto grid max-w-3xl gap-4">
          <LegalSection title="Information we collect">
            <p>
              We may collect profile data, contact details, employer company details, job preferences,
              application history, and support messages.
            </p>
          </LegalSection>

          <LegalSection title="How we use data">
            <p>
              We use this information to match candidates with jobs, support employer hiring, improve
              platform features, and respond to service requests.
            </p>
          </LegalSection>

          <LegalSection title="Data sharing">
            <p>
              We do not sell personal data. Information may be shared with relevant employers,
              candidates, service providers, or authorities when required for platform operation or
              legal compliance.
            </p>
          </LegalSection>

          <LegalSection title="Security">
            <p>
              We use reasonable technical and organizational measures to protect personal data, but no
              system can be guaranteed to be completely secure.
            </p>
          </LegalSection>

          <LegalSection title="Candidate account deletion">
            <p>Use the <Link href="/delete-account" className="link">account deletion page</Link> to submit or track a request for your Jobodaya candidate account.</p>
          </LegalSection>
        </div>
      </Section>
    </>
  );
}
