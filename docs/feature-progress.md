# Jobodaya implementation handoff

Base branch: feature/candidate-android at cceba5c. Main has a different source tree.

| Feature | Branch | Verification |
| --- | --- | --- |
| Candidate sorting | feature/jobodaya-job-sort, 6aaf8f2 | Six search tests passed |
| Candidate salary bounds | feature/jobodaya-salary-range, 210c2af, includes sorting | Seven search tests and shared typecheck passed |
| Employer preview | feature/jobodaya-post-preview, 546a0f3 | Web typecheck and whitespace check passed |
| Interview reminders | feature/jobodaya-interview-reminder, cfe2643 | Nine database tests passed. Requires migration 0055 and native push verification |
| Employer sharing | feature/jobodaya-employer-share, 87da6dc | Web typecheck passed. Chromium at 360px exercised the native share payload and manual-copy fallback with simulated browser capabilities. Supply candidate download or interim form URL before release |

| Interview attendance | feature/jobodaya-interview-rsvp, 4f7d83c | Candidate response persists and is visible to employers. PostgreSQL regression covers ownership, eligibility, retry, and reminder suppression. Migration 0056 |
| Candidate job cards | feature/jobodaya-candidate-job-cards, d8c2dc7 | Mobile search tests passed. Native share sheet and save persistence need device and staging checks |
| Work from Home posting | feature/jobodaya-wfh-posting, 757fc69 | Schema tests, PostgreSQL persistence, and a Chromium employer create/preview/error/retry check with mocked API passed. Migration 0057 |
| Downloadable QR poster | feature/jobodaya-share-poster, b02fea0 | Chromium downloaded a 1080 × 1080 PNG. Physical QR scan and production company logo loading remain to be checked |

| Contract posting | feature/jobodaya-contract-jobs, 7e431a7 | Contract duration 1–12 months, daily/monthly pay, edit and preview, candidate details and filters. New or changed contract terms go to admin review. Migration 0058 |
| Premium posting capacity | feature/jobodaya-premium-capacity, 2336fbd | Five active or pending slots, 24 contact unlocks for 30 days, referral activation. Paid price pending. Migration 0059 |
| Profile keyboard dictation | feature/jobodaya-profile-voice, cee332a | Hindi and English guidance, editable fields and normal profile save. Requires an OS keyboard with dictation support |
| Seven-day application follow-up | feature/jobodaya-waiting-applications, 182fe5d | Employer inbox reminder and up to three similar jobs for the candidate. Database regression covers repeat runs and exclusion of unavailable jobs. Migration 0060 |
| Unread notification escalation | feature/jobodaya-notification-escalation, 2f1afac | Status reminder after three hours, critical reminder after two hours, quiet hours and candidate consent. WhatsApp requires the configured provider template. Migration 0061 |

## Staging acceptance

Use the integration worktree with a staging database, API and web origin. Set the root and web environment files for those staging services. Set the mobile public origins using [the Expo setup guide](../apps/mobile/README.md). Apply the database migrations in filename order before starting the matching API and web builds. Preview or confirm the database target before applying mutations. Native push requires a development build and a matching Firebase project.

1. Post one WFH role and one Contract role, review each preview, submit, approve as admin, and check the details on the candidate app and website.
2. Apply as a candidate and retry after an interrupted connection. Check that the employer sees one application. Shortlist it, schedule an interview, and confirm both sides see the persisted attendance response after reopening.
3. Use disposable staged applications to exercise seven-day follow-up and unread notification escalation. Verify duplicate suppression and that read or declined events stop reminders.
4. Redeem Premium using qualifying test referrals. Open five posts, verify a sixth is blocked, close one, and confirm another post can use the slot.
5. Open multiple job pages, save and share one, and confirm the employer sees the signed-in view count. Download the poster and scan its QR code on a phone.

The Premium purchase price still needs approval. Live provider delivery, staging account journeys, and physical iOS and Android checks need acceptance.
