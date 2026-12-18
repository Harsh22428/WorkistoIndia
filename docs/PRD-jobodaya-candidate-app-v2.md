# Jobodaya Candidate App PRD

**Status** Implementation draft for product and engineering review  
**Date** 10 December 2026  
**Scope** Android candidate app, candidate-facing API behavior, and integration with employer web and Jobodaya Mitra

## Product outcome

A candidate can explore jobs in Hindi or English, verify their mobile number, complete a short profile, and apply from an Android phone. Jobodaya shows whether the employer viewed or responded, what to bring to an interview, and how to confirm attendance. Candidates can save and share jobs, earn referral benefits, and join Jobodaya Mitra using the same account. Candidate registration and joining carry zero fees.

The business source is *Jobodaya Employer website, Candidate App and Mitra Plan*, particularly “Jobodaya App for Candidate,” “Jobodaya Mitra Program,” and “IMPORTANT RULE.” This PRD supersedes conflicting scope in the [earlier Android PRD](PRD-candidate-android.md). The [Employer Website and Mitra PRD](PRD-jobodaya-employer-web-mitra-v2.md) owns the common identity, plan entitlements, job publication, referral attribution, and payout decisions referenced here.

## Users and scope

| User | Primary journey |
| --- | --- |
| Guest | Browse and open public jobs, switch language, and follow a job or referral link. Sign in at the point of a protected action. |
| New candidate | Verify mobile, complete quick setup, discover a job, and apply. |
| Existing candidate | Use the same profile, saved jobs, resume, and application history as on the web. Resume incomplete setup and recover access. |
| Candidate referrer | Share a Candidate ID link, see qualifying referrals and rewards, and use earned benefits. |
| Candidate who wants to join Mitra | Enter the secure web enrollment flow from Profile when eligible and return to the app afterward. |

The release covers Android candidate journeys and shared web interoperability. Employer hiring and Mitra operations run in their web portals. Candidate web access, existing read-only history, ATS tools, private resume uploads, and walk-in listings continue subject to shared privacy and entitlement rules. Keep the app usable with intermittent connectivity and on entry-level Android devices.

## Navigation and onboarding

**APP-01** Show Jobodaya branding, Hindi and English, and “Zero registration fees” and “Zero joining fees” on entry. Use mobile OTP as the main access flow. Collect name for a new candidate and preserve the verified number through setup. For existing users, resume their Candidate profile without creating a duplicate. Provide a compatible recovery route for existing password, email, and Google-linked accounts until account transition is verified. Keep the intended job, referral, or tab across access and profile selection.

**APP-02** Offer a quick setup with name, city, area, highest education, and fresher or experienced. For experienced users, offer less than one year, one to three years, and three or more years. Store a stable band and confirm how exactly three years maps before deriving any numeric ranking signal. Reuse existing profile values, allow correcting inputs, and save progress to the server. Open Home after ordinary onboarding and resume an explicit job intent when the candidate entered from a job. Offer notification permission with an explanation about jobs and interviews during onboarding. A denial still allows onboarding, browsing, and use of the inbox.

**APP-03** Use four bottom tabs, **Home, Jobs, Applications, and Messages**. Home includes a profile photo or placeholder that opens Profile, search entry, and a notification shortcut. Show categories and filters, recommended jobs with salary, nearby jobs with distance when available, profile completion, a recent application summary, and referral rewards. Keep Saved Jobs reachable from Jobs or Profile. Messages gives access to eligible recruitment conversations and to the inbox. Preserve deep links to older screens where installed versions depend on them. Use the adjusted route map when returning from sign-in, notification taps, and Android Back.

## Job discovery and applications

### Discovery and job details

**APP-04** Support search by role and city/area, categories, salary range, job type, and joining urgency. Support Full-time, Part-time, Work from Home, and Contract as discoverable choices. Keep compatible filters and legacy job types where useful. Offer Newest, Salary High to Low, and Nearest sorting. Use stable server ordering and avoid duplicate rows across pages. Request foreground location in the context of Near Me. Without permission, a fix, or usable job coordinates, offer city-based browsing and omit distances that cannot be calculated. Distinguish daily and monthly pay in display and apply an explicitly documented backend comparison policy before ranking mixed pay periods.

**APP-05** Each job card shows company, title, salary range and pay basis, city/area, posted date, No Fees, and the employer verification badge when the server confirms it. Offer Share, Save, and View Details. Details include timings, area, urgency, experience, description, screening requirements where helpful, and structured Contract or Work from Home fields when available. Preserve existing walk-in dates, venue, and authorized contact actions. Give each listing a Report Fake Job action. Share the canonical HTTPS job link using the native share sheet and handle closed, expired, unpublished, or plan-hidden listings gracefully. Display an existing application even when its public listing is no longer active.

### Apply

**APP-06** A signed-in candidate taps Apply once for an eligible job without questions. If the employer has configured screening questions, open a short form that distinguishes required and optional prompts and provides a final send action. Give a brief indication of the profile and resume information shared before the candidate taps Apply. A guest is returned to the same job after verification and can choose Apply. A deep link or sign-in completion alone cannot submit an application. Guard repeated taps and use the existing atomic uniqueness rule for one application per candidate and job. Reconcile ambiguous network responses with the existing application before offering retry.

Show “Application sent” after the server confirms the write. If the profile is incomplete, show an optional prompt to complete it for better visibility. Keep the application valid. If screening changes while the form is open, reload the latest version, preserve matching answers where valid, and ask for newly required answers. Show a clear reason when a job is no longer eligible or the candidate has already applied. Keep screening answers, navigation intent, and test diagnostics free of unnecessary persistent personal data.

### Application tracker and interviews

**APP-07** Render the server’s current state and event history, with localized labels and timestamps. An intentional employer detail open records Viewed once. Reading the employer’s list has no effect on the candidate tracker. Use the shared status contract from the [web hiring requirements](PRD-jobodaya-employer-web-mitra-v2.md#applicant-review-and-hiring).

| State | Candidate behavior |
| --- | --- |
| Applied and Viewed | Show receipt and whether the employer intentionally opened the application. Keep the waiting journey visible. |
| Shortlisted | Show next steps and expose chat only when the participant, stage, and plan rules allow it. |
| Interview Scheduled | Show date, time, timezone, mode, venue or meeting link, instructions, and documents to bring. Offer RSVP and authorized chat/contact actions. |
| Job Offered and Hired | Show the offer as a separate event. Show Hired only after the agreed hiring confirmation. |
| Rejected and Not Selected | Show a clear final outcome and retain the application history. Explain whether any related chat or interview action is closed. |

**APP-08** Send an interview reminder 12 hours before the scheduled start. At shorter notice, use the initial scheduling update unless a separate same-day rule is approved. An interview revision invalidates the old reminder and old RSVP actions. The candidate can select Coming or Not Coming and see the server-confirmed response. The employer sees the current response. Offer Call only while the employer’s interview-specific consent and the candidate’s access are valid. Check again before retrieving a number and clear stale contact details after revocation. Validate external meeting links before opening them.

**APP-09** If the employer has given no qualifying response after seven days and the application is still waiting, suggest up to three similar active jobs. Use all three when eligible results exist. Exclude the original listing and jobs the candidate already applied to. Deduplicate and suppress obsolete follow-ups using the current application state. The employer side sends a reminder with the outstanding applicant count. Use the shared response definition under web decision **D7**.

**APP-10** Keep recruitment chat participant scoped. Show outgoing progress, retry, unread state, reporting, and blocking. Use the existing chat implementation and enforce eligibility from the API at every read and send. Offer a link from each eligible application or interview to the conversation. The production chat trigger, plans, and pilot rollout follow web decision **D7**. Preserve a useful inbox when chat is unavailable. An eligible internship invitation opens the listing and requires an explicit application under the same release decision.

## Profile and career tools

**APP-11** Provide a full profile form that supports photo, date of birth, age display derived from date of birth, gender, education, experience, skills, languages, expected salary, joining availability, and desired role and location. Offer multiple selections for Full-time, Part-time, Work from Home, and Contract. Add relevant fields by role, such as licence and vehicle for drivers, bike/licence for delivery, and language or communication proficiency for sales and telecalling. Show the server-calculated completion score. Optional fields can increase it according to approved weights. Explain that completion can improve employer visibility through the agreed ranking signal. Keep sensitive fields out of ranking and apply candidate privacy controls to profile views. Preserve legacy data when a compatible client saves only part of the form.

**APP-12** Provide voice-assisted profile entry in English and Hindi. Ask for microphone permission in context, capture speech only when the candidate starts recording, and present a form review of interpreted fields. The candidate can correct or discard the result before saving. Give a manual path for denied permission, unsupported devices or language, transcription errors, and weak networks. Limit audio and transcript retention to the approved provider and data policy. Avoid sending or logging raw voice and personal fields outside the approved processing flow.

**APP-13** Generate a resume from the saved profile with one tap and show a preview. Keep existing resume upload, replacement and deletion, and reuse useful template and ATS capabilities. Require a valid reward entitlement for generated resume download and share. Verify the entitlement at the API and issue a short-lived, authorized export link. Preview authorization uses a purpose-built preview response and does not grant the export URL. Keep previously uploaded PDFs and profile photos protected through the existing authorized file access. Preserve generated assets and entitlement history during migration as permitted by the retention policy.

## Notification delivery and settings

**APP-14** Store the candidate’s eligible updates in the in-app inbox and reconcile read or opened state across devices. A route from a push or inbox item opens the appropriate authorized application, interview, message, or job. Keep durable updates discoverable when push permission is denied or Firebase is unavailable. Include role/profile scope in notification dispatch and handle token updates, sign-out, and account switches. Lock screen text is generic for private updates. Phone numbers, personal information, and message contents stay out of push previews.

| Priority | Initial delivery | Follow-up |
| --- | --- | --- |
| Normal | Job matches and tips use inbox and push within a configurable one-to-two-per-day cap. | Apply daily or instant preference without duplicate events. |
| Important | Eligible application status changes use inbox and push. | If still unopened after three hours, send one reminder push when allowed. |
| Critical | Interview scheduled or offer updates use inbox and push. The separate 12-hour interview reminder is schedule-aware. | If the original alert is unopened after two hours, use the approved push/WhatsApp/SMS escalation route within category, consent, and quiet-hours rules. |

Count an update as opened when the candidate views the authorized alert or target and the server records it. Recheck opened state, schedule revision, eligibility, device/profile status, and channel preferences at send time. Skip jobs and events that have become stale. Use idempotent scheduling and shared event keys so a restart, provider retry, duplicate push, or reschedule cannot generate repeated reminders. Keep escalation policy and paid provider channels gated by web decision **D10**. In staging, use virtual clocks and sandbox providers. Use quiet hours to defer eligible reminders when still relevant until the override policy is approved.

**APP-15** Provide daily, instant, and off modes for outbound notifications plus categories for application updates, offers, and tips. Add quiet hours, Hindi/English change, and PIN reset under the approved PIN scope. Provide Hide Phone Number and Pause Profile Visibility. Enforce those privacy settings on the API for current and future reads where applicable, including employer search and contact unlock. Show clearly how pausing affects existing applications and communication before confirmation. Include Terms, Privacy, Support, and verified account deletion with request status. Deletion explains the scope across Candidate, Employer, and Mitra profiles and follows web decision **D8**. Keep report-a-job receipts and help text about requests for money or sensitive data, including OTPs, bank details, and Aadhaar OTPs. Use the approved support call destination.

## Referrals and Jobodaya Mitra

**APP-16** Show the Candidate profile number and an attributable share link in Profile and on the referral card. Show progress, earned cards, benefit expiry, and the candidate’s generated-resume entitlement. For each qualifying referral, display a status without exposing the invitee’s personal details. Candidate rewards are tied to the ID used to share. The working staging interpretation for the 80% qualification, referral precedence, and whether milestones can stack is defined by web decisions **D4** and **D6**.

| Qualifying referrals | Benefit |
| --- | --- |
| One | Seven-day profile boost. |
| Three | Fifteen-day priority application badge. |
| Five | Fifteen-day priority application badge and generated-resume download/share entitlement. |

Apply a reward once per milestone according to the approved stacking and activation rules. The employer search and applicant views read the same server-backed boost and priority entitlements. Keep candidate benefits free of cash claims. Account changes, retries, and multiple devices share the same reward ledger.

**APP-17** Show “Become a Jobodaya Mitra” from Profile. Candidates below 80% see the relevant completion path. Eligible candidates open the authorized Mitra web enrollment with the same identity, verify contact details, and submit approved proof in the browser when required. Show a recoverable state if web enrollment is unavailable or the handoff expires. Candidate and Mitra shares use separate profile IDs and eligibility. The app links to the Mitra dashboard for referral IDs, status, and cash earnings. [Mitra enrollment and dashboard](PRD-jobodaya-employer-web-mitra-v2.md#enrollment-and-dashboard)

## Engineering and cross-surface dependencies

| Area | Implementation and compatibility |
| --- | --- |
| Expo Router and React Native | Add Home and Messages and move Profile and Saved routes while preserving supported links. Reuse native safe area, controlled form components, reusable alerts, and list virtualization. Test keyboard, focus, and Android Back on a device. |
| Identity and auth | Maintain existing Supabase Auth sessions while the shared API migrates to verified person/profile memberships. Keep secure credentials in the current protected storage, refresh account-scoped reads, and clear private caches and subscriptions across a profile switch or sign-out. |
| Jobs and hiring | Reuse shared schemas, cancellable requests, stable lists, and the atomic apply path. Version additive Contract/WFH fields, screening, status events, and interview RSVP for older clients. |
| Notification workers | Persist event and reminder state on the server. Verify transport separately from inbox behavior and authorize each target after opening. |
| Candidate data and files | Preserve photos, saved jobs, application history, resumes, and locale across app upgrades. Require connectivity for writes, show stale data when appropriate, and reconcile accepted writes after interrupted responses. Keep access tokens, raw contacts, voice content, and file URLs out of diagnostics. |
| Integrations | Use the configured API, Supabase, and website origins. Verify both staging website fallback and App Links, plus configured Firebase and provider consent before real delivery. [Mobile setup](../apps/mobile/README.md) |

Support TalkBack, scalable text, legible contrast, at least 48 dp touch targets, predictable focus, and long Hindi labels. Exercise denied location, microphone, and notification permissions, large fonts, interrupted networks, temporary website failures, and account changes. Use account-keyed state to prevent data from a previous candidate appearing after a switch. Track verified signup completion, time to first application, apply success, interview RSVP response, reminder delivery, and referral conversion with redacted events. Agree pilot targets after establishing the baseline.

## Legacy retirement

| Existing flow | Target handling and cutover gate |
| --- | --- |
| Password-first mobile sign-in and setup | Replace the primary entry with mobile OTP and quick setup after phone QA and same-account recovery pass. Keep a compatible recovery route for former credentials. |
| Jobs, Saved, Applications, and Profile tabs | Ship Home, Jobs, Applications, and Messages. Move Saved and Profile into secondary navigation and preserve bookmarks, profile history, notification links, and relevant legacy routes. |
| Extra confirmation for ordinary applications and inline screening | Replace with one explicit Apply tap or a short screening popup. Keep server-side eligibility and uniqueness. |
| Candidate-facing ARC referral wording and entry | Replace new copy and sharing with Candidate rewards and Jobodaya Mitra. Cut over link attribution together with the web migration. Resolve existing ARC links through the approved compatibility mapping. |
| Direct generated-resume export | Replace with preview plus reward-based export after the server entitlement is ready. Keep authorized access to existing uploaded resumes and settle treatment of previously granted exports with product. |
| Legacy notification sends for superseded candidate events | Turn off old dispatch for each migrated event once replacement delivery and deduplication are verified. Preserve historical inbox entries and account preferences where compatible. |

Roll out additive APIs before publishing updated navigation and copy. Use feature flags or compatible fallbacks during the app upgrade window. Disable new entry points or outbound sends if the rollout fails while preserving confirmed applications, old client access, data writes, and existing confirmed receipt history. Follow the [web legacy retirement plan](PRD-jobodaya-employer-web-mitra-v2.md#legacy-retirement-and-migration) for shared identities, links, and award processors.

## Product decisions and acceptance

The shared [decision register](PRD-jobodaya-employer-web-mitra-v2.md#product-decisions-before-release) covers Contract and WFH rules, profile IDs and referral eligibility, timing and entitlements for chat, approval for external sends, KYC, and shared-account deletion. Before enabling the affected app features, approve the quick-setup experience-band boundaries, profile scoring weights and public visibility, purpose of the PIN, mixed pay-period salary sorting, approved support contact, and voice processing and retention. These decisions can be configured independently of the core application path. In staging, use manual editing fallbacks, synthetic data, dummy rewards, and configured sandbox destinations.

| Test | Pass condition |
| --- | --- |
| APP-A1 Onboarding and identity | A new candidate verifies by OTP and reaches Home after saving quick setup. An existing web or former ARC-assisted candidate reaches the same Candidate profile and application history. Denied push does not block either path. |
| APP-A2 Navigation and discovery | In both languages, a guest opens the correct job through a share link and reaches the intended job after sign-in. Salary, sort, contract duration, WFH details, save, and no-location fallback work. |
| APP-A3 Application integrity | A no-screening job sends in one tap. A changed screening version recovers safely. Repeated taps or a lost response leave exactly one application on employer web. A closed, expired, or hidden job refuses new applications and preserves existing history. |
| APP-A4 Hiring and interview | The employer intentionally views, shortlists, schedules, and offers. Eligible updates appear in the inbox with push denied. The right interview reminder is delivered once in staging and the employer sees the current RSVP. Revoked contact and stale notification routes fail safely. |
| APP-A5 Follow-ups and communications | A seven-day clock produces at most three eligible job suggestions and the grouped employer reminder. Opening a status alert suppresses its reminder. Quiet hours and category settings apply. Chat, when enabled, checks both participants and respects blocking and closure. |
| APP-A6 Profile and files | Details and scoring are consistent with web and survive restart. Voice input requires review and can fall back to manual entry. Only a qualified candidate can request generated export. Deletion and phone/profile privacy are enforced across web and app. |
| APP-A7 Rewards and Mitra | Valid referral milestones issue once. Candidate attribution remains separate from Mitra. An eligible candidate opens the correct Mitra browser profile and can return to the app. Expired, replayed, and wrong-profile handoffs fail. |
| APP-A8 Upgrade and accessibility | Upgrading keeps profile, saves, applications, notifications and supported links. A physical Android phone passes TalkBack, large fonts, Hindi, Back, location/speech/push denial, and weak-network scenarios. |

## Delivery sequence and release

1. **Identity and compatibility.** Pair the shared profile migration, OTP recovery, source attribution, and legacy link behavior with the web team.
2. **Core candidate journey.** Ship Home, Jobs, Applications, Messages and Profile, quick setup, new job fields, one-tap application, and employer-side status and contact interoperability.
3. **Interview and notification reliability.** Join server events, inbox, RSVP, 12-hour and seven-day jobs, message access, preferences, and provider verification.
4. **Candidate rewards and Mitra.** Verify qualified reward issuance, employer ranking effect, resume export gates, and the cross-profile migration.
5. **Voice, parity, and cutover.** Exercise voice and manual fallback, upgrade paths, accessibility, and operator support. Retire legacy entry points when the corresponding replacements pass.

Before broader release, run repo type checks, mobile/API/database tests, and the Android JavaScript export. Run an end-to-end test against seeded staging with an employer publishing a job, a candidate applying once, and the employer scheduling an interview that the candidate confirms. Use Expo Go for core device flows and a configured native Android build for Firebase push and verified App Links. Record physical-device and signed-build results independently from mocks and export checks. Keep real rewards, external escalations, and legacy cutover under the corresponding approved shared decisions.
