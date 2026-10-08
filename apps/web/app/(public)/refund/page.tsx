// Refund Policy — WorkistoIndia.
import { Section } from "@/components/ui/Section";
import { LegalHeader, LegalSection, LegalList, LegalCallout } from "@/components/ui/Legal";
import Link from "next/link";

export const metadata = {
  title: "Refund Policy — WorkistoIndia",
};

export default function Refund() {
  return (
    <>
      <LegalHeader title="Refund Policy">
        How paid plans and refunds work on WorkistoIndia. See also our{" "}
        <Link href="/terms" className="link">Terms &amp; Conditions</Link>.
      </LegalHeader>

      <Section>
        <div className="mx-auto grid max-w-3xl gap-4">
          <LegalSection number="2.1" title="Payment Accepted">
            <p>
              Once a paid employer plan (job-posting pack, featured job, etc.) is activated, the payment
              is generally non-refundable, unless special situations apply (as mentioned below).
            </p>
          </LegalSection>

          <LegalSection number="2.2" title="When Refund May Be Given">
            <p>Refund may be considered if:</p>
            <LegalList
              tone="check"
              items={[
                "A payment is made but no job is actually posted or activated.",
                "The service is not delivered due to a technical issue, system error, or server problem within WorkistoIndia.",
              ]}
            />
            <LegalCallout tone="warning">
              The refund request must be sent within 7 days from the date of payment. After 7 days, no
              refund will be processed except in exceptional cases at WorkistoIndia&rsquo;s discretion.
            </LegalCallout>
          </LegalSection>

          <LegalSection number="2.3" title="Situations Where No Refund Will Be Given">
            <LegalList
              tone="cross"
              items={[
                "If the user has already posted jobs and the service was delivered as promised.",
                "If the user chose the wrong plan or package by mistake (for example, selected a higher plan by accident).",
                "If the user violated the Terms & Conditions (fake employer, fake job, fraud, or spam activity).",
                "No refund will be given if the user does not get a job or suitable candidate, as job availability and candidate availability are market-dependent and not guaranteed by WorkistoIndia.",
              ]}
            />
          </LegalSection>

          <LegalSection number="2.4" title="How to Request a Refund">
            <p>
              To request a refund, email:{" "}
              <a className="link" href="mailto:support@workistoindia.com">support@workistoindia.com</a>
            </p>
            <p>Include the following details:</p>
            <LegalList
              items={[
                "Your full name and registered email address",
                "Payment ID / transaction ID",
                "Name and date of the plan purchased",
                "A brief explanation of why you are requesting a refund",
              ]}
            />
          </LegalSection>

          <LegalSection number="2.5" title="Refund Process and Time">
            <p>
              WorkistoIndia will review your refund request within 3&ndash;5 working days and inform
              you of the decision by email. If approved, the refund will be processed to your original
              payment method, and the time taken to reflect in your account depends on your bank or
              payment provider.
            </p>
          </LegalSection>
        </div>
      </Section>
    </>
  );
}
