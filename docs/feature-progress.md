# Jobodaya implementation handoff

Base branch: `feature/candidate-android` at `cceba5c`. `main` has a different source tree and remains unchanged.
Integration branch: `integration/jobodaya-flow` (worktree: `tmp/jobodaya-integration`).

| Feature | Branch | Migration | Verification |
| --- | --- | --- | --- |
| Candidate sorting | `feature/jobodaya-job-sort` (`6aaf8f2`) | — | Search tests passed |
| Candidate salary bounds | `feature/jobodaya-salary-range` (`210c2af`, includes sorting) | — | Search tests and shared typecheck passed |
| Employer preview | `feature/jobodaya-post-preview` (`546a0f3`) | — | Web typecheck and whitespace check passed |
| Interview reminders | `feature/jobodaya-interview-reminder` (`cfe2643`) | `0055` | Database regression passed; native push verification open |
| Employer sharing | `feature/jobodaya-employer-share` (`87da6dc`) | — | Web typecheck and 360px Chromium share/fallback check passed; supply candidate download or interim form URL before release |
| Interview attendance | `feature/jobodaya-interview-rsvp` (`4f7d83c`) | `0056` | PostgreSQL regression covers ownership, eligibility, retry, and reminder suppression |
| Candidate job cards | `feature/jobodaya-candidate-job-cards` (`d8c2dc7`) | — | Mobile search tests passed; native share sheet and save persistence need device and staging checks |
| Work from Home posting | `feature/jobodaya-wfh-posting` (`757fc69`) | `0057` | Schema tests, PostgreSQL persistence, and Chromium create/preview/error/retry check passed |
| Downloadable QR poster | `feature/jobodaya-share-poster` (`b02fea0`) | — | Chromium downloaded a 1080 × 1080 PNG; physical QR scan and production logo loading open |
| Contract posting | `feature/jobodaya-contract-jobs` (`7e431a7`) | `0058` | Duration 1–12 months, daily/monthly pay, edit/preview, candidate details/filters, admin review on new/changed terms |
| Premium posting capacity | `feature/jobodaya-premium-capacity` (`2336fbd`) | `0059` | Five active or pending slots, 24 contact unlocks for 30 days, referral activation; paid GST-inclusive ₹ price pending |
| Profile keyboard dictation | `feature/jobodaya-profile-voice` (`cee332a`) | — | Hindi and English guidance, editable fields, normal profile save; requires OS keyboard dictation |
| Seven-day application follow-up | `feature/jobodaya-waiting-applications` (`182fe5d`) | `0060` | Employer inbox reminder and up to three similar jobs; database regression covers repeat runs and unavailable jobs |
| Unread notification escalation | `feature/jobodaya-notification-escalation` (`2f1afac`) | `0061` | 3h status / 2h critical reminders, quiet hours, consent; WhatsApp requires configured provider template |
| Scoped referral attribution | `feature/jobodaya-referral-attribution` (`b6e1e13`) | `0062` | Atomic signup reward attribution to the source profile |
| Job moderation & resubmission | `feature/jobodaya-job-moderation` (`4905d9a`) | `0063` | Rejection feedback required; quota-aware resubmission |
| Distinct job view counts | `feature/jobodaya-job-view-counts` (`6b0f766`) | `0064` | Counts distinct signed-in candidate views and excludes unpublished jobs |
| Public profile numbers (`C-`/`E-`/`JM-`) | `feature/jobodaya-role-profiles` (`9305f49`) | `0065` | RLS-protected table, `ensure_person_profiles` RPC, API route, web UI; requires verified mobile to add secondary role number |
| Joining urgency | `feature/jobodaya-joining-urgency` (`d7465e3`) | `0066` | Shared enum/labels (EN/HI), DB column + updated nearby RPC, API/web/mobile filter and display, mobile search test |
| Auth navigation test schema alignment | `fix/jobodaya-auth-job-schemas` (`8380311`) | — | Uses real shared job schemas in auth navigation tests |
| Resume preview & referral PDF unlock | `feature/jobodaya-resume-reward` (`b5c7488`) | — | Free previews and referral-gated PDF export unlock |
| Employer interviews JSX fix | `integration/jobodaya-flow` (`3eb71a3`) | — | Closed conditional `<section>` in `apps/web/app/employer/interviews/page.tsx` |

## Latest integrated verification (`integration/jobodaya-flow`)

All checks ran cleanly after merging all feature branches and applying the multi-agent DB/API/web/mobile audit fixes:

- `build:shared`: **passed**
- `build:api`: **passed**
- `typecheck` (all 4 workspaces — `api`, `mobile`, `web`, `shared`): **passed** (0 errors)
- `test` (**163 passed, 0 failed**):
  - `@workisto/api`: 62 passed
  - `@workisto/mobile`: 43 passed
  - `@workisto/db`: 16 passed (includes `0063`, `0064`, `0065`, and `0066` PostgreSQL regressions)
  - `@workisto/shared`: 42 passed

### Audit fixes applied

- **Database**: Added `SET search_path = ''` in `0057`; closed `NULL` `plan_expiry` bypass in `0059` and `0063`; preserved extended `referral_priority_until` and added `UPDATE OF placement_id` trigger coverage in `0062`.
- **API & Web**: Returned `402` on quota/expiry errors during `?resubmit=1`; normalized blank `referral_code` to `null` in `/auth/sync`; hid screening questions on walk-in job previews; passed `Boolean(user.mobile && user.mobile_verified)` to `PersonProfiles`; surfaced `apiErrorMessage(...)` in `PersonProfiles` and candidate resume page; used Next `<Link>` for `/verify-phone`; corrected edit-page status copy for rejected jobs.
- **Mobile**: Fixed loading text styled as red error and double horizontal padding on Jobs; fixed template selection/busy states, error placement, separate download/share spinners, tabular numerals, and localized counts on Career Tools and Share Rewards; added bottom safe-area inset and per-button busy states in Inbox; fixed error colors and RSVP state in Interviews, Profile Wizard, and Job Card Actions; moved `joining_urgency` inside `styles.facts` and added `lineHeight` on Job Detail title.

### Remaining known items

- **Metro worktree bundling (`bundle:android`)**: In `tmp/jobodaya-integration`, Expo export failed to resolve `@workisto/shared` (junction/Metro resolution inside `tmp/` worktree). Verify `bundle:android` after merging into the root checkout or adding monorepo Metro resolution if running from a worktree.
- **Physical device & hosted QA**: Actual Android font/Devanagari rendering, TalkBack focus order, keyboard dictation, safe-area bars, native share sheet, QR scan, live OTP/WhatsApp/push delivery, and staging acceptance steps below.

## Open decisions & configuration before release

1. **GST-inclusive ₹ price** for the 30-day Premium Post plan (5 active jobs) — required to enable paid checkout.
2. **Candidate app download URL or interim form URL** — required for employer job sharing links.
3. **WhatsApp provider template** — required for unread notification escalation delivery.
4. **Firebase project & native development build** — required for native push notifications (remote push is intentionally disabled in Expo Go).

## Staging acceptance

Use the integration worktree with a staging database, API and web origin. Set the root and web environment files for those staging services. Set the mobile public origins using [the Expo setup guide](../apps/mobile/README.md). Apply migrations `0055`–`0066` in filename order before starting the matching API and web builds. Preview or confirm the database target before applying mutations.

1. Post one WFH role and one Contract role, review each preview, submit, approve as admin, and check the details on the candidate app and website.
2. Apply as a candidate and retry after an interrupted connection. Check that the employer sees one application. Shortlist it, schedule an interview, and confirm both sides see the persisted attendance response after reopening.
3. Use disposable staged applications to exercise seven-day follow-up and unread notification escalation. Verify duplicate suppression and that read or declined events stop reminders.
4. Redeem Premium using qualifying test referrals. Open five posts, verify a sixth is blocked, close one, and confirm another post can use the slot.
5. Open multiple job pages, save and share one, and confirm the employer sees the signed-in view count. Download the poster and scan its QR code on a phone.
6. Verify `C-` / `E-` / `JM-` profile number generation (and verified-mobile gating) and joining urgency filtering in both English and Hindi on web and mobile.

Live provider delivery, staging account journeys, and physical iOS and Android checks (small screens, keyboard overlap, large EN/HI text, TalkBack, native share sheet, QR scan, OS keyboard dictation) still need acceptance.
