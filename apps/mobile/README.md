# Jobodaya Candidate Android

This workspace implements candidate access, profile onboarding, job discovery and screening, applications, interviews, private files, resume generation and ATS analysis, profile-view analytics, safety reporting, transactional push, and account deletion. The app opens the candidate Mitra portal in the browser. Employer web manages hiring, internship invitations, and post-pilot chat. [Candidate app PRD](../../docs/PRD-candidate-android.md)

## Run with Expo Go on Windows

Use Node.js 22.13 or newer on a supported even-numbered release and Expo Go for SDK 58 on your Android phone. Run the commands in VS Code's terminal from the repository root. Android Studio, Java, and an emulator are not required for Expo Go.

```powershell
npm.cmd ci
npm.cmd run mobile:setup
```

Setup creates `apps/mobile/.env.local` only when it is missing and never replaces an existing file. Fill in these settings with the actual deployed service origins:

```dotenv
EXPO_PUBLIC_API_BASE_URL=https://api.your-domain.com
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-public-supabase-key
EXPO_PUBLIC_WEB_BASE_URL=https://your-domain.com
JOBODAYA_GOOGLE_SERVICES_FILE=
```

Use plain `https://`, no backslashes, and no `/api` suffix or other path. Use the same Supabase project as the API and a publishable or legacy anon key. Server secret and service role keys must never go in the mobile environment. Keep the Firebase setting empty for Expo Go; remote push is disabled in Expo Go even if a native Firebase file is configured.

Check the settings before starting:

```powershell
npm.cmd run mobile:check
# Optional: check the public API and website from this PC, without sending credentials.
npm.cmd run mobile:check -- --network
```

The normal start command validates configuration offline and explains missing values, URL typos and unsafe key types before Metro starts. The optional network check distinguishes a reachable API from an unavailable website. A failed website check can affect help and Mitra links even when job browsing works.

For backend maintainers: apply database migrations through `0054` before updating the API. Point the API and app at the same Supabase project and provision private `resumes`, `candidate-photos`, and `mitra-kyc` buckets with the API storage bootstrap. The server resume renderer needs Chrome for Testing installed for Puppeteer or a configured `PUPPETEER_EXECUTABLE_PATH`. None of those server tools need to run on the phone.

Start Metro with a fresh cache after the SDK upgrade.

```powershell
npm.cmd run mobile -- --clear
```

Connect the PC and phone to the same Wi-Fi, open Expo Go, and scan the terminal's QR code. The start script explicitly targets Expo Go even when `expo-dev-client` is installed. If your network prevents the phone reaching Metro, try a tunnel:

```powershell
npm.cmd run mobile:tunnel
```

The API must also be reachable from the phone. Prefer the HTTPS staging API configured above; `localhost` on the phone refers to the phone itself. A Metro tunnel exposes the JavaScript development server, not your backend API.

Remote push notifications are disabled in Expo Go; the in-app inbox still works. Firebase setup and verified Android App Links require a native build and are not needed for Expo Go testing.

### Common startup problems

- **A required setting is missing or invalid:** edit the mobile `.env.local` named in the error. The root API `.env.local` does not configure Expo. Never paste the root server environment into the app.
- **The phone cannot connect to Metro:** put it on the same Wi-Fi, allow Node.js through the private-network firewall if prompted, or use `npm.cmd run mobile:tunnel`. A tunnel may require Expo's tunnel dependency to be installed when prompted.
- **The app opens but jobs fail:** run the network check. The API must be running this branch's compatible backend changes, and must be reachable from the phone. `localhost` means the phone itself. A Metro tunnel does not publish the backend API.
- **An old bundle or Expo version mismatch appears:** stop Metro, keep Expo Go on SDK 58, run `npm.cmd ci`, then `npm.cmd run mobile -- --clear`. Use the new terminal QR code.
- **A browser link returns 404:** correct or deploy the configured web service. The mobile app does not host the website.

## Optional native development build

For native push and verified App Link testing, use a development build. Building locally requires Java and the Android SDK version required by Expo SDK 58.

```powershell
npm.cmd run android --workspace apps/mobile
npm.cmd run start:dev --workspace apps/mobile
```

The development package ID is `com.jobodaya.candidate.dev`. A configured web origin adds Android App Links for `/jobs/` and `/ref/candidate`. Host the matching `/.well-known/assetlinks.json` using the app signing certificate for the build under test. The web routes handle links on devices without the app.

Set `JOBODAYA_GOOGLE_SERVICES_FILE` to the local Firebase Android configuration path before a native build. Match the Firebase Android registration to the installed package and configure the API's Firebase Admin variables for the same project. Use a fresh native build after changing Firebase configuration. The inbox remains available independently of push permission and Firebase.

Set `MITRA_WEB_ENROLLMENT_PATH=/mitra/enrollment` on staging to test the built-in portal. The browser checks the same candidate account before redeeming the five-minute, single-use handoff. Set the approved `MITRA_REQUIRED_PROOFS` list using `identity`, `address`, and `student`, and configure `MITRA_IDENTITY_KEY` with a stable 32-character or longer secret before enabling document intake. Test with disposable accounts and demonstration documents. Use Superadmin → Jobodaya Mitra to review submitted proofs. Finance controls use `MITRA_RATE_CARD_VERSION`, `MITRA_RATE_CARD_DATE`, and `MITRA_MIN_PAYOUT_PAISE`. They require successful INR payments with verified `mitra_service`, `mitra_invoice_reference`, and `mitra_net_paise` metadata. Use synthetic receipts and payout references during QA.

Configure the verified Resend sender for deletion OTPs and receipts. `/delete-account` accepts requests and receipt lookups. `/superadmin/candidate-deletions` tracks review and completion. On staging, set `CANDIDATE_ERASURE_POLICY_ID` and `CANDIDATE_ERASURE_HIRING_RECORDS` to `erase` or `anonymize` for disposable accounts. In production, approve the corresponding retention, legacy-file, vendor, and backup procedures before enabling the completion action. The operator records the evidence reference before the app erases owned private uploads, Auth access, and account data.

To test the employer-side extensions on staging, set `INTERNSHIP_INVITATIONS_ENABLED=true` and `RECRUITMENT_CHAT_ENABLED=true` on the API. Enable chat for production after the core pilot. An internship invite opens the listing for an explicit application. Chat opens after shortlisting and closes for new messages after rejection, hiring, a vacancy closure, or a block.

## Verify the Android workspace

```powershell
npm run typecheck --workspace apps/mobile
npm run test --workspace apps/mobile
npm run bundle:android --workspace apps/mobile
npm test
```

The mobile app uses React 19.3 while the website uses React 18. Expo Doctor currently flags those two workspace installations as duplicates. The Android bundle resolves only the mobile app's React runtime; keep that check when changing dependency resolution.

On a device, verify these flows against a seeded staging environment.

- Filter and open a listing, switch to Hindi, and open the same listing through a verified job link.
- Register or sign into a candidate account. Repeat sign-in with an existing ARC account, then reject an employer account from the candidate app. Restore the session after restarting the app and check sign-out during a network outage.
- Save and apply to a published job. Confirm one application reaches the employer, then check Viewed, Shortlisted and Interview Scheduled in the inbox. Verify the document checklist and test phone consent before and after revocation.
- Update a profile, upload and remove a private PDF, and report a job. Check that the report reference appears in the moderator queue.
- Resume incomplete onboarding, edit previously completed steps, and replace and remove a photo. Verify the web reads the same profile.
- Publish required and optional text questions in the employer portal. Apply from mobile and web, including from a stale question form, and verify the employer sees the original prompts alongside submitted answers.
- On a Firebase-configured build, grant and deny push permissions, tap an alert from a cold start, and verify revocation after sign-out and account switches. Cover offline sign-out followed by reconnection.
- Use a disposable candidate to confirm deletion with an email code. Check suspension, device revocation, public receipt lookup, and the transition to review in Superadmin.
- With an approved Mitra destination deployed, check eligibility below and above 80%, browser sign-in, wrong-account access, expiration and one-time redemption.
- Generate PDFs from all four resume templates. Upload a text-based and a scanned PDF, check the ATS result, and confirm a generated export leaves the previous upload available. Open a profile from employer Applications and check the candidate’s view count.
- Search by role, state or city text, job type, salary, experience, sector, and category. Try Near Me with Android location allowed and denied. Check the city fallback and sort order.
- From employer Applications, invite an applicant to an active internship and open it from the candidate inbox. Shortlist an applicant, exchange messages, mark them read, block and unblock the conversation, and check the Superadmin report queue. Verify another account cannot read the conversation.
- In the Mitra test portal, submit dummy proofs, approve from Superadmin, sign up via a referral link, and verify the linked pseudonymous referral. Exercise qualifying and ineligible receipts and the minimum-payout check.
- Complete an erasure request for a disposable account and verify private files and Auth access are removed, the receipt reads Completed, and the selected hiring-record policy is applied.

The Expo export verifies the JavaScript bundle. Use Expo Go for core device QA and a native development or signed staging build for Firebase push and verified App Links.
