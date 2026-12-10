# AppGallery Reviewer Notes — Storno.ro

Paste the section below into the AppGallery Connect submission form under
"App description for reviewers" / "Test account information".

---

## What this app does
Storno.ro is a Romanian e-invoicing platform that lets businesses issue fiscal
invoices, delivery notes, receipts, and proforma documents, and synchronise
them with ANAF e-Factura (SPV) — Romania's mandatory electronic invoicing
system, operated by the National Tax Agency (ANAF).

## Target market
Romanian SMEs and accountants. UI defaults to Romanian; English available.

## No Google Mobile Services
This Huawei build is compiled without:
- Firebase Cloud Messaging (push notifications are disabled on AppGallery)
- Google Sign-In (sign-in button is hidden)
- Google Play Services dependencies of any kind

The app should run on HMS-only devices without crashing or prompting the user
to install Google Play Services.

## Test account
- Server: https://api.storno.ro (the only server — auto-detected by the app)
- Email and password: sent in the review submission form, not kept in this file.
- Pre-loaded with a sample company, sample clients, and a few invoices.

(Account does not require Romanian tax credentials to use most features. The
ANAF SPV connection is optional and not required for the review.)

## Permissions justification
- POST_NOTIFICATIONS — used for in-app notification banner; push delivery is
  not active on this build.
- Camera (iOS only, via expo-image-picker) — used to capture profile pictures.
  Not requested at startup; only when user taps the avatar.
- Photo library / files — used to attach images and PDFs to invoices.
- Biometrics (FaceID / fingerprint) — optional app-lock feature.

## In-app purchases
None. Subscription is managed externally on the storno.ro web platform; the
app does not include payment flows.

## Privacy & data
- Privacy policy: https://storno.ro/privacy
- Terms of service: https://storno.ro/terms
- Data is stored on Storno.ro servers in the EU (GDPR-compliant).
- The app does not collect data for advertising. No third-party analytics SDKs
  beyond Sentry (crash reporting only, no PII collected by default).

## Categories
- Primary: Business
- Secondary: Finance

## Age rating
- Suggested: 3+ (no objectionable content)

## Languages supported in-app
Romanian (default), English, French, German.

## Known limitations on AppGallery vs Play Store version
- Push notifications: disabled (planned for a future release with HMS Push Kit)
- Google Sign-In: not available (use email + password, MFA, or passkey)
- All other features identical
