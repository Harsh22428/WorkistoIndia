// Refund Policy — WorkistoIndia.
import { Container, Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import Link from "next/link";

export const metadata = {
  title: "Refund Policy — WorkistoIndia",
};

export default function Refund() {
  return (
    <>
      <section className="border-b border-ink-100 bg-white">
        <Container className="py-10">
          <Badge tone="brand">Legal</Badge>
          <h1 className="mt-4 font-display text-3xl font-bold md:text-4xl">Refund Policy</h1>
          <p className="mt-2 text-ink-600">
            How paid plans and refunds work on WorkistoIndia. See also our{" "}
            <Link href="/terms" className="link">Terms &amp; Conditions</Link>.
          </p>
        </Container>
      </section>

      <Section>
        <div className="prose prose-sm max-w-3xl text-ink-700">
          <h2>2.1 Payment Accepted</h2>
          <p>
            Once a paid plan (job-posting pack, premium visibility, etc.) is activated, the payment is
            generally non-refundable, unless special situations apply (as mentioned below).
          </p>

          <h2>2.2 When Refund May Be Given</h2>
          <p>Refund may be considered if:</p>
          <ul>
            <li>A payment is made but no job is actually posted or activated.</li>
            <li>
              The service is not delivered due to a technical issue, system error, or server problem
              within WorkistoIndia.
            </li>
          </ul>
          <p>
            The refund request must be sent within 7 days from the date of payment. After 7 days, no
            refund will be processed except in exceptional cases at WorkistoIndia&rsquo;s discretion.
          </p>

          <h2>2.3 Situations Where No Refund Will Be Given</h2>
          <ul>
            <li>If the user has already posted jobs and the service was delivered as promised.</li>
            <li>
              If the user chose the wrong plan or package by mistake (for example, selected a higher
              plan by accident).
            </li>
            <li>
              If the user violated the Terms &amp; Conditions (fake employer, fake job, fraud, or spam
              activity).
            </li>
            <li>
              No refund will be given if the user does not get a job or suitable candidate, as job
              availability and candidate availability are market-dependent and not guaranteed by
              WorkistoIndia.
            </li>
          </ul>

          <h2>2.4 How to Request a Refund</h2>
          <p>
            To request a refund, email:{" "}
            <a className="link" href="mailto:support@workistoindia.com">support@workistoindia.com</a>
          </p>
          <p>Include the following details:</p>
          <ul>
            <li>Your full name and registered email address</li>
            <li>Payment ID / transaction ID</li>
            <li>Name and date of the plan purchased</li>
            <li>A brief explanation of why you are requesting a refund</li>
          </ul>

          <h2>2.5 Refund Process and Time</h2>
          <p>
            WorkistoIndia will review your refund request within 3&ndash;5 working days and inform you
            of the decision by email. If approved, the refund will be processed to your original
            payment method, and the time taken to reflect in your account depends on your bank or
            payment provider.
          </p>
        </div>
      </Section>
    </>
  );
}
