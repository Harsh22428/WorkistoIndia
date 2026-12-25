# Jobodaya candidate mobile product

## Register

product

## Users

Indian job seekers using Android phones, in English or Hindi, including guests exploring openings and existing candidates managing the same account as the website. They need to find relevant work, understand a listing, apply deliberately, and track an authoritative result. The implementation must cope with interrupted connections and small screens.

## Product Purpose

Provide native candidate access to Jobodaya's existing hiring service. Jobs, Saved, Applications, and Profile are the four main destinations. Public browsing remains available before sign-in; protected actions preserve their intended job through authentication. Employers and recruitment partners manage hiring through the website.

## Brand Personality

Clear, reliable, accessible. Keep the existing Jobodaya name and blue identity. Communicate actual saved, applied, verification and application states from the server. Use plain language and visible recovery paths rather than technical implementation messages in candidate flows.

## Anti-references

Do not recreate the desktop website inside a native screen. Do not interrupt public browsing with a registration gate. Do not imply that an application succeeded before the server confirms it, invent verification badges, or mix employer administration into candidate navigation. Avoid decorative effects that obscure job information or add runtime dependencies.

## Design Principles

- Put relevant jobs and their company, location and salary ahead of secondary filters.
- Give comparable actions and states consistent visual treatment.
- Preserve intentional navigation, input and account privacy across failures.
- Make application status, errors and empty states understandable in both languages.
- Keep the local development path usable from VS Code and Expo Go on a physical phone, without Android Studio.

## Accessibility & Inclusion

Use meaningful TalkBack labels, at least 48 dp touch targets, sufficient text contrast, scalable text, and layouts that accommodate long Hindi strings. Keep keyboard focus and screen insets usable. Do not rely on color alone for state. Device checks must include large text, system back, permission denial, and keyboard overlap.

## Established context

This captures existing direction from [the candidate Android PRD](../../docs/PRD-candidate-android.md), especially navigation, candidate journeys, accessibility and connectivity; the current mobile UI; and the user's established Expo Go workflow. It documents refinement of the existing product rather than a new brand direction.
