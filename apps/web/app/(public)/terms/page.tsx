// Terms & Conditions — WorkistoIndia.
// The "market conditions" / availability clause (1.10) lives in this file.
import { Container, Section } from "@/components/ui/Section";
import { Badge } from "@/components/ui/Badge";
import Link from "next/link";

export const metadata = {
  title: "Terms & Conditions — WorkistoIndia",
};

export default function Terms() {
  return (
    <>
      <section className="border-b border-ink-100 bg-white">
        <Container className="py-10">
          <Badge tone="brand">Legal</Badge>
          <h1 className="mt-4 font-display text-3xl font-bold md:text-4xl">Terms &amp; Conditions</h1>
          <p className="mt-2 text-ink-600">
            Please read these Terms carefully before using WorkistoIndia. See also our{" "}
            <Link href="/refund" className="link">Refund Policy</Link>.
          </p>
        </Container>
      </section>

      <Section>
        <div className="prose prose-sm max-w-3xl text-ink-700">
          <h2>1.1 Purpose of the Site</h2>
          <p>
            WorkistoIndia is an online job portal that connects job seekers with employers (companies
            and agencies). It is a job-finding platform and not a direct job-provider.
          </p>

          <h2>1.2 User Responsibilities</h2>
          <ul>
            <li>
              Users must provide accurate and truthful information (name, education, experience, phone
              number, preferred location) in their profile.
            </li>
            <li>Fraud, fake information, spam or misuse of the platform is strictly prohibited.</li>
            <li>
              WorkistoIndia has the right to remove or block any fake, misleading or inappropriate
              profile/job at any time, without prior notice.
            </li>
          </ul>

          <h2>1.3 Employers / Agencies</h2>
          <ul>
            <li>
              Employers must provide genuine details such as company name, address, phone, email and
              valid documents (GST, PAN, ROC, etc.) for verification.
            </li>
            <li>All jobs posted on the website must be real and actually available.</li>
            <li>
              Employers are not allowed to charge any fee (registration fee, training fee, deposit,
              etc.) from candidates. If such activity is detected, the employer&rsquo;s account may be
              suspended or blocked.
            </li>
          </ul>

          <h2>1.4 Payment and Charges</h2>
          <ul>
            <li>
              Employers can purchase paid plans (for example: extra job posts, boost job visibility,
              featured listings).
            </li>
            <li>
              All payments are processed through secure online payment gateways. Cash payments to
              WorkistoIndia are not accepted.
            </li>
          </ul>

          <h2>1.5 User Conduct</h2>
          <ul>
            <li>
              The website must be used only for legitimate job search and job posting activities.
            </li>
            <li>
              Any attempt to post fake jobs, defraud candidates, or misuse employer data is a
              violation of these terms.
            </li>
            <li>
              If fake jobs or fraudulent behavior is reported, WorkistoIndia may suspend or block the
              user&rsquo;s account immediately.
            </li>
          </ul>

          <h2>1.6 Limitation of Responsibility</h2>
          <ul>
            <li>WorkistoIndia is only a platform that connects job seekers and employers.</li>
            <li>
              We do not guarantee job offers, salary, payment, or working conditions; these are the
              responsibility of the employer.
            </li>
            <li>
              WorkistoIndia shall not be liable for any loss or damage arising from the user&rsquo;s own
              false information, misuse of the platform, or failure to verify employers.
            </li>
          </ul>

          <h2>1.7 Privacy and Data</h2>
          <ul>
            <li>
              User details such as name, phone number, email, job preferences, and basic profile data
              are used only for job matching and communication between candidates and employers.
            </li>
            <li>
              We will not sell or share user data to third parties without explicit consent, except
              where required by Indian law or in cases of fraud investigation.
            </li>
          </ul>

          <h2>1.8 Changes to Terms</h2>
          <ul>
            <li>WorkistoIndia reserves the right to modify these Terms &amp; Conditions at any time.</li>
            <li>By continuing to use the website, users agree to the updated terms.</li>
          </ul>

          <h2>1.9 Contact / Complaints</h2>
          <p>
            For any issue (fake job, spam, technical error, or general feedback), users can contact:
          </p>
          <ul>
            <li>
              Email:{" "}
              <a className="link" href="mailto:support@workistoindia.com">support@workistoindia.com</a>
            </li>
            <li>Contact form available on the website.</li>
          </ul>

          <h2>1.10 Availability of Jobs and Candidates</h2>
          <p>
            The availability of vacancies as well as suitable candidates depends entirely on market
            conditions and is not under the control of WorkistoIndia.
          </p>
          <p>
            WorkistoIndia does not guarantee that a job seeker will get a job or that an employer will
            get the required candidates through the platform.
          </p>
          <p>
            If a job seeker or an employer does not get the desired job or candidate, WorkistoIndia
            will not be held responsible and no refund will be given under such circumstances.
          </p>
        </div>
      </Section>
    </>
  );
}
