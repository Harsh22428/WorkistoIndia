# Jobodaya mobile design system

## Scope and scene

An English- or Hindi-speaking candidate scans jobs on a handheld Android phone in ordinary daylight, often between other activities. A light, high-contrast interface keeps listings readable and actions obvious. This is the product register.

## Color strategy

Restrained: mirror the existing website's #1f43f0 primary blue and #1933c5 wordmark/secondary blue. Use its cool ink neutrals and #eef4ff panels, with a small orange wordmark accent. Jobs uses the shared wordmark in its navigation header. Language controls live in the Jobs and account navigation headers. Use dark ink text, readable muted labels and quiet dividers. Give success and destructive actions distinct semantic roles alongside explicit text. Native React Native styles use supported sRGB hex values; do not pass browser-only OKLCH values to Android views.

## Typography

Use Android's native system font to support English and Hindi without extra font downloads. Give screen titles, job titles, salary, body copy and secondary metadata a clear scale and weight hierarchy. Keep body and form text readable, preserve font scaling and avoid fixed-height containers that clip long labels.

## Layout and navigation

Keep Jobs, Saved, Applications and Profile in persistent bottom navigation, with consistent line icons and visible labels. Use navigation headers for page chrome and safe-area handling. Keep the inbox reachable from Jobs and Applications. The initial Jobs viewport contains one role search bar, location/Near Me/filter controls, and results. City and secondary fields expand inline; a valid search collapses them, while invalid input stays open for correction. Show company identity, authoritative verification, job title, salary and location in flat listing rows separated by hairlines. Group Profile actions by purpose and put account deletion after routine account actions.

## Components and states

Shared fields have visible labels, focus feedback, useful keyboard behavior and error descriptions. Primary and secondary actions share sizing and spacing, have at least 48 dp touch targets, and expose disabled and busy state. Use native inline surfaces and dividers rather than nested cards. Show distinct loading, empty, error and successful states with an appropriate next action.

Account screens use unboxed forms on a white surface, with one navigation title and a short introduction. Registration and reset show Details and Verification steps, the actual code destination, password confirmation and visibility, and a 30-second resend countdown. An optional ARC referral field expands on request and is already visible for referral links. Verification snapshots bind registration to the details used to request the code. A consumed-code proof is held only in component memory for a retry after a failed final request, then discarded on success, changed details, a new code or token rejection.

## Design guidance and tokens

Apply the official Expo [Native UI](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-native-ui), [Design System](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-design-system) and [UI](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-ui) skills. The reviewed installation used commit `8f2b6c0c65533e695243aa401eaa1cb6f1fe86c2`. Extend the established palette, spacing, radii and typography in `src/ui.tsx`; do not introduce a competing theme. Preserve the app's fixed blue brand and light appearance. Keep the existing Expo Go-compatible controlled inputs and virtualized job results.

## Icons, imagery and motion

Use Expo-supported Ionicons with consistent stroke, size and alignment. Icons supplement readable labels. No photographic assets, generated mockups or decorative illustrations are required for this usability refinement. Avoid new decorative animation; changes should communicate interaction state and remain comfortable with reduced motion.

## Verification

Validate TypeScript and bundle resolution after shared-component changes. Check actual Android text scaling, Hindi wrapping, TalkBack focus, keyboard behavior, safe-area insets and touch targets on a physical phone. JavaScript rendering or export alone is not device verification.
