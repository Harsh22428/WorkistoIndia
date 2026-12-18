# Jobodaya Employer Website and Mitra PRD

**Status** Implementation draft for product and engineering review  
**Date** 10 December 2026  
**Scope** Employer website, Jobodaya Mitra website, admin and support workflows, and the shared API and data changes they require

## Product outcome

Employers can verify their company, publish and share a job, review suitable applicants, schedule interviews, and record the outcome from the Jobodaya website. Candidates see the same job and application events in the [Candidate App PRD](PRD-jobodaya-candidate-app-v2.md). A person can use one verified phone number for a Candidate, Employer, and Mitra profile. Jobodaya Mitra replaces public ARC enrollment and supports referrals from candidates, employers, and people joining independently.

The business source is *Jobodaya Employer website, Candidate App and Mitra Plan*, particularly “Website flow Plan for Employer,” “Jobodaya Mitra Program,” and “IMPORTANT RULE.” Use this PRD for the revised product scope. The [earlier pricing PRD](PRD-pricing-plans.md) and [earlier Android PRD](PRD-candidate-android.md) document legacy behavior and compatibility considerations.

## Users and responsibilities

| User | Responsibilities and access |
| --- | --- |
| Employer | Manage their own company, jobs, applicants, contact entitlements, interviews, hiring outcomes, plans, and referral benefits. |
| Candidate | Apply from Android or the supported candidate web flow. Join Mitra from the candidate profile after reaching the eligibility threshold. |
| Mitra | Apply through Candidate, Employer, or Other. After approval, share a Mitra referral link and see only referral codes, status, and their own earnings. |
| Moderator | Approve or reject jobs, review company verification evidence, and triage job or recruitment reports within assigned permissions. |
| Hiring operations | Review Assisted and Bulk requests, manage the agreed scope of service, and record placements and replacement claims. |
| Finance and KYC reviewers | Review authorized proof, payment, placement, and payout records. Apply and audit commission transitions within assigned permissions. |
| Customer care | Receive employer support conversations and hiring feedback, reply, and escalate where necessary. |

## Shared accounts and profile IDs

**WEB-01** Use one verified person identity per normalized mobile number. Give that person at most one profile of each supported type, with stable public profile numbers prefixed `C-`, `E-`, and `JM-`. Generate unique opaque suffixes and keep internal keys, phone numbers, and emails private. One person can create an additional profile after verification. Existing profile IDs, ownership, and history remain linked. The active profile is explicit in app and web sessions, and the API checks membership, active profile, and resource ownership for every protected operation.

**WEB-02** Offer WhatsApp OTP, email OTP, and Google sign-in to employers, with recovery for existing accounts. Bind OTPs to their purpose and verified destination, enforce expiry, reuse controls and resend limits, and give a clear fallback if a provider is unavailable. A Google/email match can prompt account linking with verified proof. A match alone does not authorize linking or role changes. Keep admin and operator roles separate from self-service profile creation. Switch profile without exposing cached private data from a different profile.

**Engineering baseline.** The current `users` schema has a unique mobile number and a single role. Introduce a person-to-profile association through additive migration. Preserve existing Supabase Auth identities and internal IDs referenced by profiles, applications, jobs, files, and payments. Backfill verified relationships, report ambiguous identity collisions for operator resolution, and keep the older app/API contract working through the transition. [Current user schema](../packages/db/migrations/0001_init.sql)

## Employer experience

### Company profile and verified recruiter badge

**WEB-03** Separate personal profile and company profile. Accept optional business type, Udyam, GST, office/business photo, logo, website, description, and existing contact and address fields. Show which items affect the completion score and which documents are needed for verification. Score completion and verify documents on the server. Award the verified employer badge when the approved profile rubric reaches 100% and document review passes. Apply the agreed rubric to optional and inapplicable fields under **D8**. Make the verified recruiter badge exportable for the employer’s site and social profiles and provide a current verification destination. Hide revoked verification on future job renders and badge checks.

### Dashboard and customer care

**WEB-04** Provide navigation for New Job Post, Your Job Posts, applicant activity, Messages, Profile, Suggestions, Refer and Unlock, and customer care. Show post status, views, applications, plan availability, and pending applicant actions. Explain browser notification permission and keep employer updates available in the site when browser notifications are unavailable. Customer-care conversations have open and resolved states, assigned visibility, and a support reply history. Collect hiring experience and suggestions after vacancy closure or when marked unfilled, and provide a separate general feedback entry. Route feedback to the support queue with the relevant job reference where available.

### Job form and publication

**WEB-05** Require job title, salary range and pay basis, location area, experience or fresher/both, and working hours or an appropriate flexible schedule. Collect joining urgency and employer-defined screening questions during drafting. Generate an editable description from the structured fields. Keep a manual editing path if generation fails. The preview uses the same public fields and status labeling as the candidate-facing listing. It never publishes a job or exposes drafts externally. Allow the employer to return to the form before choosing Post. Preserve support for existing internship and walk-in records.

| Posting type | Required type-specific information | Candidate presentation |
| --- | --- | --- |
| Full-time or Part-time | Common job fields and schedule. | Show type, schedule, area, salary, and joining urgency. |
| Contract | Duration, monthly/daily pay, salary, start date, extension choice, and whether PF/ESI, leave, or other benefits apply. Permanent conversion is optional. The employer issues the contract and pays the candidate directly. | Show duration, such as “Contract · 6 months,” the pay basis, start date, benefits, and extension terms. Publish only after manual review. |
| Work from Home | Eligible geography, fixed/flexible shift, required device and internet, equipment provider, reporting/targets, training availability/duration/cost, and office attendance/frequency. | Show eligibility and equipment requirements. Offer Work from Home filtering in public web and Android. |

Model employment type and work mode separately in shared data so existing jobs stay readable and Contract and Work from Home can be represented accurately. Provide both as discoverable choices in relevant forms and filters. Validate structured fields on the API. Keep old published jobs readable when these fields are absent. Apply new validation to new posts and to resubmissions or edits that change the governed fields. Use the approved duration policy under **D1**.

**WEB-06** Use Draft, Pending Review, Live, Rejected, Closed, Expired, and plan-hidden publication states. Ordinary posts start in manual review for the first three qualifying posts. After that threshold, eligible ordinary jobs auto-publish if employer status, entitlement, and moderation rules allow it. Contract jobs always require review. Use **D3** for the threshold definition. Admin rejection requires a candidate-safe employer-facing reason, an audit record, and a resubmit path. Resubmit as a new revision of the same job, with a fresh decision and idempotent plan accounting. Avoid double charges and keep rejected drafts private.

**WEB-07** On publication, show the live notification and the social-sharing prompt. The employer job row shows views, application count, and Share. Generate a card with company name/logo, job title, salary range, city/area, truthful verification badge, no-fees messaging, and a short HTTPS link and QR code. Both resolve to the same public job. Use app links and browser fallback for released builds. Use the approved temporary Google Form only during the transition specified in **D9**. Define views as public detail opens under a documented deduplication rule, and count applications from unique server-confirmed application records. A closed or unpublished job URL shows that status without taking a new application.

### Applicant review and hiring

**WEB-08** Search and filter applicants by job, stage, skills, availability, and relevant work/location criteria. Sort by job-fit score with a visible explanation of job-related signals and a fallback when scoring is unavailable. A defined profile completion signal may improve ranking. Keep sensitive profile attributes out of scoring. An intentional open marks an application Viewed once. Listing rows alone do not mark applications Viewed. Contact unlock checks the active plan and candidate phone privacy, charges once per qualifying entitlement, and logs the decision. Show screening prompts and submitted answers as they were when the candidate applied.

**WEB-09** Support shortlisting, rejection, interview scheduling, Job Offered, Hired, Not Selected, and closing or marking a vacancy unfilled. Closing a job preserves the existing application and interview history. If the employer can reject remaining applicants in bulk, require an explicit preview and confirmation under **D7**. An employer can invite a candidate to an eligible internship, subject to **D7**, and the candidate still decides whether to apply.

Use the following staging progression under **D7**. Store interview state separately from the application stage so a reschedule or cancellation never erases a later hiring decision.

| Action | Allowed progression and event |
| --- | --- |
| Candidate applies | Create one Applied record and emit the receipt. A replay resolves to the same application. |
| Employer opens an applicant | Applied advances to Viewed. Reopening a later stage preserves that stage. |
| Employer reviews or schedules | Applied or Viewed can advance to Shortlisted or Rejected. A scheduled interview is attached to the eligible shortlisted application and emits Interview Scheduled. |
| Employer records an outcome | Shortlisted or interviewed can move to Job Offered or Not Selected. A confirmed accepted hiring outcome records Hired. Treat a status correction as an explicit audited action. |
| Employer closes the vacancy | Reject future applications. Existing decisions and interview records remain readable. Apply the agreed cancellation or closure behavior to future actions. |

**WEB-10** Let employers schedule physical or online interviews with date, time and timezone, location or meeting link, document checklist, instructions, and a per-interview phone visibility choice. A schedule change creates a new reminder revision and invalidates old RSVP actions. Show the candidate’s Coming or Not Coming response. Candidate chat opens when allowed by workflow and plan under **D7**. The phone number is returned only if current employer consent and participant checks permit it. Record durable application and interview events for the candidate inbox and reminders. Send a seven-day employer reminder with the number of still-waiting applicants, grouped by employer and linked to the relevant applicants. Use the shared timer rules below.

## Employer plans and rewards

**WEB-11** Display four employer plans in the dashboard and public pricing. Keep collapsed cards to a short summary, with More Details, a comparison table, and employer FAQs. Show the approved GST-inclusive total and payment timing before checkout, with zero registration fees and no hidden charges. Candidates pay zero registration or joining fees. Employer plan rules apply on the server to both direct API actions and the website.

| Plan | Posting and applicant access | Service and payment |
| --- | --- | --- |
| Free Job Post | One 30-day post, up to 30 applicant detail views under the approved counting rules, five contact unlocks, standard share template, and hiring updates. | Self-service and free. Verified employer badge remains tied to verification. |
| Premium Post | 30 days, one active post under the staging interpretation in **D2**, unlimited applicant details, 24 contact unlocks, one featured placement, share template, and candidate chat where eligible. | Paid upfront or unlocked via three qualifying employer referrals. Confirm sale price and offer duration. |
| Assisted Hiring | Jobodaya creates the post, calls and screens candidates, schedules interviews, and sends two to three ready-to-join shortlisted candidates for the final interview. Contact access is restricted to shortlisted candidates. Follow up to joining. | Starts at ₹1,999 per candidate. The plan lists payment within seven days of joining and a 45-day replacement guarantee. Provide a request form and team contact. |
| Bulk Hiring | Five or more candidates or positions, unlimited posts under the comparison table, unlimited applicant details, and contact access as needed. Include priority listing, resume shortlisting help, screening and interview coordination per service scope, and a dedicated contact. The package excludes calling, deep screening, and a replacement guarantee. | Starts at ₹999 per candidate or position, with volume quote and payment at joining. Provide a request form and team contact. |

**WEB-12** Enforce plan limits using versioned entitlements. Measure distinct permitted applicant detail views separately from total applications and from contact unlocks. Use **D2** for view and edit counting and for Premium. Respect documented plan start and expiry, outstanding purchases, active jobs, and authorized refunds during migration. Assisted and Bulk request records track the request, quote acceptance, workflow owner, shortlist/interviews, joining evidence, invoice/payment, and replacement case where applicable. Each payment event and entitlement activation can be retried without duplicate effects. Keep employer purchase and applicant data scoped to the active employer.

**WEB-13** Attribute Employer referral benefits to the sharing Employer ID. A new referred employer completing 60% earns the referrer a one-day Job Boost card. The referred employer’s first eligible paid plan earns the referrer a one-week Featured Job card. Track qualifying referrals toward Premium under **D6**. Issue each milestone once for its qualifying source event. Show the card’s earned, available, used, or expired state, the eligible job and activation rules, and the benefit end time. A Candidate or Mitra link follows the rules for its own source profile, even if the recipient becomes an employer.

## Jobodaya Mitra

### Enrollment and dashboard

**WEB-14** Provide “Become a Jobodaya Mitra” in Candidate and Employer Profile and a standalone Other path for a person with neither profile. Show “Complete your profile” for Candidate or Employer profiles below 80% and return eligible users to the intended enrollment flow. Other has its own verified identity and required fields. Require both verified mobile and email for one linked Mitra profile. If a standalone Mitra later adds a Candidate or Employer profile, preserve the original Mitra enrollment. Prefill approved name and contact fields, permit corrections through verification, and collect applicable approved proof. The source specifies Aadhaar plus another accepted identity/address document, with a student ID path. Implement only the approved combinations, evidence storage and retention under **D8**. Give access to the dashboard after KYC approval. Support draft, submitted, changes requested, and approved states and an explanation when proof must be replaced.

**WEB-15** Give approved Mitras Home, Referred Candidates, Referred Employers, Income, and return to main profile where applicable. The referral lists expose only the referred profile ID and status. Aggregate income and the rate-card version/effective date are visible to the owner. Use a browser handoff from Android that is account-bound, short lived, and single use. Browser login and handoff resolve to the same profile. Keep uploaded proof and full evidence in authorized reviewer workflows. The current candidate-only Mitra portal and ledger provide a starting point. [Mitra API](../apps/api/src/routes/mitra.ts) · [Mitra enrollment and award schema](../packages/db/migrations/0052_mitra_candidate_portal.sql)

### Attribution and commissions

**WEB-16** Store one attributable source for each referred signup under **D4**. Record the source profile ID/type, referred profile ID, qualification and rule version. Bind attribution to the accepted link through signup, OAuth, and verification. Apply self-referral and duplicate qualification checks and give operators an auditable review path for ambiguous cases. Candidate-origin shares earn candidate rewards, Employer-origin shares earn employer benefits, and Mitra-origin shares earn eligible cash only. A person can share from any of their eligible profiles, each with its own link.

**WEB-17** Credit cash only after Jobodaya receives the relevant qualifying payment and the required evidence is verified. Candidate signup, profile completion, and application alone earn zero commission. Free Post, Premium candidate placements, Contract posts/placements, and Work from Home posts/placements earn zero placement commission. Assisted and Bulk candidate placement requires a matching paid service, a confirmed joining or offer record from the employer, and an employer-confirmed salary. An eligible referred employer’s first paid Assisted or Bulk order earns **15% of the net amount received excluding GST**. Keep Premium employer purchases pending the policy under **D5**. Evaluate refunds, cancellations, and ineligible line items at the payment/placement level before awarding.

| Service | Employer-confirmed salary and commission |
| --- | --- |
| Assisted Hiring | Up to ₹18,000 earns ₹250. Above ₹18,000 through ₹28,000 earns ₹500. Above ₹28,000 earns ₹1,000. |
| Bulk Hiring | Up to ₹15,000 earns ₹150. Above ₹15,000 through ₹25,000 earns ₹300. Above ₹25,000 earns ₹500. |

**WEB-18** Record a referred signup as Pending while the conditions are outstanding. Move eligible earnings to Verified when the required conditions pass and to Payable once KYC and minimum payout conditions pass. Mark Paid only when an operator or payment system records the confirmed payout reference. Use On Hold for suspected misuse or disputed evidence and Cancelled for disqualification or clawback. Record reasons and review actions for both. Record refunds, corrections, and clawbacks as audited transitions or adjustments, preserving original amounts and the rate card used. Use integer paise, unique qualifying-event keys, durable payout references, and operator identities. Keep duplicate callbacks and concurrent payout attempts from creating extra awards or payments.

## Shared API and operational rules

| Owner | Data and behavior |
| --- | --- |
| Auth and profile API | Own verified identity, memberships, public profile numbers, profile completion, and profile-scoped sessions. Existing authentication and recovery remain compatible through cutover. |
| Jobs and plan API | Own posting fields and revisions, publication, share URLs, counters, marks of verification, service orders, and entitlements. Return explicit current eligibility and compatible representations to web and app. |
| Recruitment API | Own application uniqueness, status transitions, interview schedule and RSVP revisions, participant access, chat consent and privileges, employer contact sharing, and candidate phone privacy. |
| Referral and commission APIs | Own source attribution, approval thresholds, rule versions, reward issuance, earnings state changes, minimum payout checks, and migration reconciliation. |
| Notification workers | Use persisted application and interview events for inbox, push, and follow-ups. Deduplicate by recipient, event, schedule revision, and channel. See [Candidate App notifications](PRD-jobodaya-candidate-app-v2.md#notification-delivery-and-settings). |

Keep existing Express routes and Supabase records where compatible. Publish shared schemas and event examples before updating consumers. Validate staged deployments against both old and new client versions. Authorized writes update the record and persist a recoverable event in one transaction where consistency requires it. Workers retry independently, suppress stale or cancelled work immediately before sending, and record delivery outcome. Evaluate seven days from the last qualifying application event under **D7**. Store timestamps in UTC and display them in the intended timezone.

Scope employer, moderator, finance, and customer-care permissions independently. Protect company documents, candidate records, and Mitra KYC using private storage and time-limited, authorized access. Redact personal information in logs, analytics, notifications, and public links. Record configuration versions on plans, referrals, and payouts. Track publish time, job-to-first-application time, applicant response rate, interview completion, support queue age, and commission reconciliation exceptions. Set pilot targets after baseline measurement and review the numbers by workflow and app version.

## Legacy retirement and migration

| Existing feature | Target handling and cutover gate |
| --- | --- |
| ARC and BD public registration, “Refer ARC,” and old partner landing CTAs | Replace public ARC acquisition with Mitra registration. Preserve old URLs as source-aware redirects for new arrivals and a migration route for existing participants. Freeze new legacy awards at cutover. Decide whether BD lead tools and assisted registration serve a continuing internal role before changing their access. |
| ARC/BD profiles, partner points, monthly bonuses, payout queues, and referral codes | Inventory every active profile, code, balance, payment, claim, and document reference. Map eligible members after verification. Reconcile totals and outstanding payouts before stopping the recurring awarding jobs. Preserve archived statements and protected support access. Follow the approved KYC and retention treatment for records that do not migrate. |
| Legacy employer tiers, credit purchase and redemption offers | Remove retired offers from new checkout and the employer catalogue. Honor recorded paid entitlements through expiry or documented conversion. Record balances, conversions, refunds, and old plan labels in historical invoices and ledgers. |
| Candidate payments and ARC activation purchases | Keep removed purchase paths retired. Preserve historical transactions and support/refund handling where applicable. |
| All-manual approval for ordinary jobs | Replace with first-three-post policy after review queues, reasons, resubmission, and moderation checks are ready. Preserve mandatory manual Contract review. |
| Temporary job-share Google Form | Retire the form from new share cards when app download and web/app fallbacks are verified. Existing public job/short links continue to resolve. |

**Cutover sequence.** First deploy additive tables and compatibility reads. Backfill verified memberships and legacy link mappings, then rehearse with copied or synthetic staging records. Compare account, job, application, payment, referral, and ledger totals and resolve exceptions. Enable new flows for a controlled cohort. At cutover, establish one writer for each award type, stop new legacy signup and award issuance, and reconcile queued work. Keep old read paths available while valid clients and active entitlements depend on them. Archive legacy data after approved retention and reconciliation, with separate authorization for any permanent purge. Roll back by disabling new entry points and new award issuance while preserving newly created profiles, audit records, and payment state. Confirm how to resume processing before restoring any legacy writer.

## Product decisions before release

| ID | Decision | Staging behavior until approved |
| --- | --- | --- |
| D1 | Contract prose says 3–12 months and the field table says 1–12. Confirm which applies and how the three-month managed-service minimum interacts. | Use 3–12 months on new Contract drafts and keep duration configurable. Existing listings remain readable. |
| D2 | Confirm Premium one active post and five edits versus five posts, what counts as an edit or applicant view, the start of the 30-day clock, Free chat entitlements, and approved plan prices. | Model one live Premium slot with up to five edits and count distinct first opens of Free applicant details. Keep plan parameters configurable and checkout test-only. Applicants can still apply while details are masked at the view cap. |
| D3 | Decide whether three prior posts means submitted, approved, or currently live. Confirm moderation override and eligibility. | Count three distinct previously approved ordinary jobs. Hold Contracts and flagged posts for review. |
| D4 | Confirm whose profile must reach 80% for candidate rewards and 100% for Mitra cash. Confirm link precedence and cross-profile referrals. | Model the referred qualifying profile as the threshold owner, use the first valid referral captured at verified signup, and keep cash and cards mutually exclusive for that attribution. Award issuance remains controlled until approved. |
| D5 | Confirm whether first Premium purchase earns a Mitra commission, its rate, and how mixed Contract/WFH invoices affect employer-order commission. | Award only verified Assisted/Bulk test events. Evaluate invoice lines individually, hold ambiguous orders for review, and exclude Contract/WFH postings and placements. |
| D6 | Define what qualifies one of the three Employer referrals for Premium, card activation/expiry, repetition, stacking, and refunds. Confirm candidate reward stacking and resume unlock duration. | Use the 60% verified employer milestone for staging, issue each event once, and use a persistent test-only resume export entitlement. |
| D7 | Confirm shortlist versus interview chat start, plans that include it, existing pilot flag policy, employer bulk rejection, internship invitation timing, the seven-day response definition, and Job Offered/Hired semantics. | Use interview scheduled for pilot chat tests with eligible participants. Treat Viewed as activity rather than a substantive response, preserve explicit employer actions, and keep chat, bulk rejection, and invitations separately gated. Use an offer as a stage preceding confirmed hiring. |
| D8 | Approve company and Mitra KYC requirements, minimum payout, evidence ownership/access, retention, old partner balance handling, pause/phone visibility semantics, and deletion across profiles. | Use demonstration proof and payments only, restrict KYC to scoped test reviewers, and preserve existing records during the migration rehearsal. Candidate and shared-account deletion follow the agreed scope and retention. |
| D9 | Supply the approved short-link/app download destinations and temporary Google Form URL if needed. Confirm the trigger for removing it. | Share the staging public job URL. Enable the temporary form only on a specifically configured destination. |
| D10 | Approve Assisted/Bulk quotes, tax display, invoice timing, guarantees, and the final notification escalation/quiet-hours policy for real provider sends. | Use staging quotes and sandbox sends. Record attendance and reminders without publishing commercial terms or sending paid escalations before approval. |

## Acceptance and release

| Test | Pass condition |
| --- | --- |
| WEB-A1 Shared identity | One verified phone creates or accesses all three eligible profiles with distinct IDs. A mismatched OAuth/OTP identity cannot link to another person. Profile switching cannot expose another profile’s protected data. |
| WEB-A2 Publish and share | An employer drafts, previews, posts, receives a live update, and shares a QR/link that loads the same job. The first-three threshold, reviewer rejection and resubmit, Contract manual review, and WFH fields all pass. |
| WEB-A3 Plans and operations | With concurrent requests, Free and Premium limits, single active slot, unique unlock charging, valid expiry, paid/referral unlocks, and refunds behave consistently. Operations tracks an Assisted/Bulk case from request through joining and payment. |
| WEB-A4 Hiring | A candidate applies once, the employer intentionally views and moves the application, and the candidate receives each eligible state. The employer reschedules and receives current RSVP. Revoking contact consent stops subsequent retrieval. |
| WEB-A5 Mitra enrollment and privacy | Candidate, employer, and standalone test accounts can reach their correct eligibility or review state. One Mitra can enroll per person, wrong-profile handoffs fail, and only permitted referral fields are returned. |
| WEB-A6 Awards | Test candidate and employer reward thresholds, source-profile attribution, each slab boundary, qualifying first order, payment retry, Contract/WFH exclusions, minimum payout, and refund/clawback reconciliation. |
| WEB-A7 Retirement | Legacy links resolve as designed, active paid entitlements work after migration, starting and ending balances reconcile, and old award jobs cannot create new awards after cutover. |

Deliver in order of shared identity and attribution foundations, employer publication and plan entitlements, the Android hiring journey and notifications, then Mitra migration and commercial enablement. Continue independent UI and API work while unresolved product values are limited to staging. Before rollout, pass API and migration tests, web browser flows, the Android cross-surface acceptance run, and an operator rehearsal for moderation, support, KYC, reconciliation, and rollback. Publish the supported API contract, configuration versions, and owner contacts with the release record.
