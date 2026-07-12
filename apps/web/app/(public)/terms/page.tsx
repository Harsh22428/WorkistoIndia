// Terms & Conditions — WorkistoIndia.
// The "market conditions" / availability clause (1.10) lives in this file.
import { Section } from "@/components/ui/Section";
import { LegalHeader, LegalSection, LegalList } from "@/components/ui/Legal";
import Link from "next/link";

export const metadata = {
  title: "Terms & Conditions — WorkistoIndia",
};

export default function Terms() {
  return (
    <>
      <LegalHeader title="Terms & Conditions">
        Please read these Terms carefully before using WorkistoIndia. See also our{" "}
        <Link href="/refund" className="link">Refund Policy</Link>.
      </LegalHeader>

      <Section>
        <div className="mx-auto grid max-w-3xl gap-4">
          <LegalSection number="1.1" title="Purpose of the Site">
            <p>
              WorkistoIndia is an online job portal that connects job seekers with employers (companies
              and agencies). It is a job-finding platform and not a direct job-provider.
            </p>
          </LegalSection>

          <LegalSection number="1.2" title="User Responsibilities">
            <LegalList
              items={[
                "Users must provide accurate and truthful information (name, education, experience, phone number, preferred location) in their profile.",
                "Fraud, fake information, spam or misuse of the platform is strictly prohibited.",
                "WorkistoIndia has the right to remove or block any fake, misleading or inappropriate profile/job at any time, without prior notice.",
              ]}
            />
          </LegalSection>

          <LegalSection number="1.3" title="Employers / Agencies">
            <LegalList
              items={[
                "Employers must provide genuine details such as company name, address, phone, email and valid documents (GST, PAN, ROC, etc.) for verification.",
                "All jobs posted on the website must be real and actually available.",
                "Employers are not allowed to charge any fee (registration fee, training fee, deposit, etc.) from candidates. If such activity is detected, the employer’s account may be suspended or blocked.",
              ]}
            />
          </LegalSection>

          <LegalSection number="1.4" title="Payment and Charges">
            <LegalList
              items={[
                "Employers can purchase paid plans (for example: extra job posts, boost job visibility, featured listings).",
                "All payments are processed through secure online payment gateways. Cash payments to WorkistoIndia are not accepted.",
              ]}
            />
          </LegalSection>

          <LegalSection number="1.5" title="User Conduct">
            <LegalList
              items={[
                "The website must be used only for legitimate job search and job posting activities.",
                "Any attempt to post fake jobs, defraud candidates, or misuse employer data is a violation of these terms.",
                "If fake jobs or fraudulent behavior is reported, WorkistoIndia may suspend or block the user’s account immediately.",
              ]}
            />
          </LegalSection>

          <LegalSection number="1.6" title="Limitation of Responsibility">
            <LegalList
              items={[
                "WorkistoIndia is only a platform that connects job seekers and employers.",
                "We do not guarantee job offers, salary, payment, or working conditions; these are the responsibility of the employer.",
                "WorkistoIndia shall not be liable for any loss or damage arising from the user’s own false information, misuse of the platform, or failure to verify employers.",
              ]}
            />
          </LegalSection>

          <LegalSection number="1.7" title="Privacy and Data">
            <LegalList
              items={[
                "User details such as name, phone number, email, job preferences, and basic profile data are used only for job matching and communication between candidates and employers.",
                "We will not sell or share user data to third parties without explicit consent, except where required by Indian law or in cases of fraud investigation.",
              ]}
            />
          </LegalSection>

          <LegalSection number="1.8" title="Changes to Terms">
            <LegalList
              items={[
                "WorkistoIndia reserves the right to modify these Terms & Conditions at any time.",
                "By continuing to use the website, users agree to the updated terms.",
              ]}
            />
          </LegalSection>

          <LegalSection number="1.9" title="Contact / Complaints">
            <p>For any issue (fake job, spam, technical error, or general feedback), users can contact:</p>
            <LegalList
              items={[
                <>
                  Email:{" "}
                  <a className="link" href="mailto:support@workistoindia.com">support@workistoindia.com</a>
                </>,
                "Contact form available on the website.",
              ]}
            />
          </LegalSection>

          <LegalSection number="1.10" title="Availability of Jobs and Candidates">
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
          </LegalSection>
        </div>
      </Section>
    </>
  );
}
