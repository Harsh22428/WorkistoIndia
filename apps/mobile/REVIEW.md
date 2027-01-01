# Mobile engineering review

Reviewed on 29 November 2026 for Windows, VS Code, and Expo Go on a physical Android phone. The three work streams cover reliability, interface clarity, and independent coordination/review. Existing backend and web work is preserved.

## Fixed and verified

| Problem | Change | Evidence |
| --- | --- | --- |
| Expo Go attempted unsupported remote push setup | Use Expo's `isRunningInExpoGo()` check and defer notification module initialization | Push regressions cover Expo Go with Firebase configured and native builds with push enabled |
| Incorrect API origins produced duplicate `/api` paths or confusing failures | Validate plain origins before starting Metro and in the mobile request helper | Configuration tests reject path suffixes, malformed schemes, embedded credentials, backslashes, and placeholder addresses |
| Expired or suspended sessions left stale candidate state | Clear rejected sessions and private caches after terminal authentication failures; refresh reads once and never replay mutations | Session tests cover rejected reads/mutations, suspension, temporary network errors, and normal permission failures |
| Old authentication cleanup could remove a newly signed-in account | Serialize local auth mutations and reject stale operations | Tests delay old requests and cleanup while a new sign-in completes |
| Concurrent session persistence could mismatch encryption keys and values | Serialize storage operations per session key | Tests cover concurrent initial writes, pending-write sign-out, corrupted data, and queue recovery |
| Failed chat read receipts were silently treated as acknowledged | Advance the acknowledgement only on success; show an error and retry action | Chat tests cover retrying the same messages and out-of-order acknowledgements |
| Registration/reset completion could return to an unrelated screen or duplicate Sign in | Dismiss to the existing Sign in route, preserving only valid job context | Navigation tests cover normal history, referral/reset entry, and invalid route parameters |
| Running the app required workspace-specific commands and manual configuration diagnosis | Add `mobile`, `mobile:setup`, `mobile:check`, and `mobile:tunnel` commands with safe environment checks | Existing mobile `.env.local` was preserved byte-for-byte during setup verification; normal startup performs no network probes |

The interface work improves search/filter hierarchy, grouped profile actions, native icons, keyboard-safe forms, input focus states, and loading/empty/error presentation. Sign-in returns to the protected tab that launched it, preserves a valid intended job, and uses Jobs when there is no previous screen. The coordinator reviewed the changes and the primary agent completed integration checks. This is code-level verification; actual Android UI verification is still required.

## Current validation

- All workspace TypeScript checks passed after the interface integration; mobile checks passed again after the final navigation refinement.
- The complete test suite passed: 134 tests consisting of 62 API, 35 mobile, 8 database and 29 shared-package tests. Mobile coverage includes authentication forms, push, sessions, encrypted storage, chat, configuration and navigation.
- Android JavaScript export passed with the native icon font bundled. An export is not an installed APK or a physical-device test.
- The new root `npm.cmd run mobile` command started Metro and served an SDK 58 Expo Go Android manifest; its temporary test server was then stopped.
- Expo's dependency compatibility check and a clean-install dry run passed.
- Checked normal-text color pairs meet a 4.5:1 contrast threshold; measured ratios range from 4.95:1 to 17.54:1 for primary text, secondary text, primary actions, accent and error text. TalkBack and large-text layout checks remain device work.
- `mobile:setup` preserved the existing environment file byte-for-byte, and offline configuration checks passed without printing credentials.

Run from the repository root:

```powershell
npm.cmd run mobile:setup
npm.cmd run mobile:check
npm.cmd run mobile:check -- --network
npm.cmd run typecheck
npm.cmd test
npm.cmd run bundle:android --workspace apps/mobile
npm.cmd run mobile -- --clear
```

## Dead-code cleanup

After integration, an additional unused-code audit covered all 42 mobile TypeScript files, including Expo Router entry points. Removed the unused `Application` type, an unused locale binding, two unused helper exports, and seven unused shared-schema enum imports. The helper implementations remain internally used. No unreferenced mobile source exports, orphaned source modules, or unused StyleSheet entries were found by the checked source graph after cleanup.

Enabled `noUnusedLocals` and `noUnusedParameters` in the mobile TypeScript configuration. The post-cleanup checks passed: all workspace type checks, all 123 automated tests (62 API, 24 mobile, 8 database, 29 shared), the Android bundle export, and the offline mobile environment check. These are automated and source-level checks; the physical-phone QA matrix below still applies.

## Frontend alignment and authentication refinement

The follow-up interface pass uses the current website's blue/ink/orange palette, a native Jobodaya wordmark, bilingual language switching, shared account form styling and two-step verification. Jobs retains an inbox shortcut. Registration and password reset include password confirmation and password visibility; code destinations and resend countdowns are visible. Field labels and helper text remain localized.

Registration now snapshots the normalized details used to request a code. The short-lived verification proof stays in memory when the final registration request fails, so a retry does not consume the same OTP twice. New requests, changed details and expired/invalid tokens discard that proof. Duplicate taps are guarded, failed delivery leaves a fallback available, and incorrect codes preserve the form for recovery.

Eleven additional tests exercise the real shared validation schemas and screen handlers with simulated API responses: email and WhatsApp signup, normalization and referrals, consent and matching passwords, single-use proof retries, wrong codes, cooldowns, password reset purpose, duplicate login/code requests, delivery fallback, snapshot binding and expired proofs. These do not send real messages, create hosted accounts or prove live Supabase sign-in. Those checks require controlled test accounts and phone QA.

Final follow-up validation passed all workspace type checks, all 134 automated tests, Android export and the mobile environment check. The unused-code pass checked 45 mobile TypeScript files and found no unreferenced source exports or StyleSheet entries.

## Expo design skill pass — November 30, 2026

Compared mobile design skills against their actual source and the current React Native/Expo stack. Installed the official Expo `expo-native-ui`, `expo-design-system`, and `expo-ui` skills at reviewed commit `8f2b6c0c65533e695243aa401eaa1cb6f1fe86c2`. These are agent guidance, not application runtime dependencies. The app retains its existing Expo Go-compatible controls and virtualized search list.

Jobs now uses the navigation header for the wordmark, language control, inbox and top inset. Replaced the large introduction and stacked search form with one role search bar and compact location/Near Me/filter controls. City and other filters expand on demand. Successful search closes filters; invalid numeric input keeps them open. Job, Saved and Application rows use flat surfaces and hairline dividers. Profile groups use simpler rows. Account forms have more field width, no enclosing card, and no repeated registration/reset heading. Optional referrals expand on request; referral links keep the field visible. Shared tokens remain in `src/ui.tsx`.

Forty mobile regression tests passed, including five new search tests covering trimmed queries, repeated-query refresh, city/type application and clearing, validation recovery, location allow/deny, verified-employer labels and correct job navigation. Signup tests still cover referral attribution after expanding the optional field. Mobile TypeScript, Android bundle export and the offline environment check passed. Removed obsolete header/eyebrow styling, unused translations and unused palette/spacing tokens; the source scan found no unused StyleSheet entries.

An isolated, ignored React Native Web preview rendered the actual Jobs, account and Profile components with sample data and browser adapters for native navigation/services. Browser checks passed at 320, 360 and 390 px; inspected English/Hindi layouts, expanded filters, registration action access, password visibility and a simulated sign-in failure. No horizontal page overflow or JavaScript page errors appeared in those checks. The preview is a layout approximation; it does not verify Android fonts, native headers, keyboard insets, TalkBack, real login, hosted OTP delivery or Expo Go startup. Phone QA remains required.

## Outstanding service and device checks

### Website deployment

`npm.cmd run mobile:check -- --network` reached the configured API health and job-discovery endpoints successfully. The configured website origin returned HTTP 404. Confirm the deployed website origin before relying on browser-based help, policy, deletion, or Mitra flows. A format-valid URL alone does not prove those routes are deployed. No replacement domain was guessed and no deployment was changed.

### Dependency advisories

The mobile production dependency audit reports two underlying advisories, including vulnerable-package chains through Expo tooling. This is separate from app startup or bundle validation.

| Advisory | Installed path and affected range | Exposure and required follow-up |
| --- | --- | --- |
| [Zod oversized collection memory exhaustion, high](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) | `node_modules/zod`, installed 3.25.76; affected `<4.6.6`, patched in 4.6.6 | Mobile response validation and shared/backend schemas use Zod. Large malformed collections can cause excessive validation work and memory use. The backend's JSON request limit bounds requests but does not replace a dependency fix. Plan a coordinated Zod 4 migration across shared schemas and their consumers, with API and application regressions. |
| [minimatch globparts amplification, moderate](https://github.com/advisories/GHSA-g3hv-75wg-m249) | `node_modules/@expo/fingerprint/node_modules/minimatch`; affected `>=7.0.0 <11.0.1`, patched in 11.0.1 | The advisory requires `optimizationLevel >=2` and attacker-controlled patterns. Installed `@expo/fingerprint` 0.22.0 uses `{dot:true}` with the default level 1, and its source documents that this vulnerable mode is not enabled. This is an audit finding in fingerprint tooling, not a reproduced remote mobile attack. Monitor a compatible Expo/fingerprint update; do not force a new minimatch major or downgrade Expo to satisfy the audit automatically. |

No `npm audit fix --force` was run. The compatible mobile/Expo dependencies remain on SDK 58. No audit finding is described as fixed merely because the bundle succeeds.

## Phone QA still required

The following checks require a real phone and appropriate test accounts. They are not verified by TypeScript, mocked regression tests, or a JavaScript export.

| Flow | Verify on a physical phone |
| --- | --- |
| Startup and networking | Scan the QR code; confirm Jobs loads over Wi-Fi, then test the Metro tunnel. Both the phone and PC must separately reach the backend. |
| Search and layout | Check a narrow screen, larger system text, English/Hindi, expanded filters, Near Me allow/deny, and list refresh. |
| Forms | Open the keyboard, focus the next field, reveal/hide a password, submit invalid input, and confirm actions remain reachable. |
| Authentication | Sign in, restart, background/foreground, expire a session, switch accounts, and sign out during a network outage. |
| Applications and messages | Save/apply once, reconcile a failed request, retry a read receipt, and verify the employer sees the expected application/message state. |
| Private files | Pick, upload, open, replace, and remove a PDF/photo using actual Android document and photo providers. |
| Browser flows | Verify the configured website paths and Mitra handoff after the website deployment is confirmed. |
| Native-only features | Remote push and verified Android App Links require a configured native build; they cannot be approved from Expo Go testing. |

No commit, push, PR, production deployment, or account mutation was performed as part of this review.
