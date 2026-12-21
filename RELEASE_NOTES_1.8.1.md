# Storno.ro 1.8.1, release notes

## Store copy (App Store / Google Play)

RO: Remedieri de erori la pornirea aplicației și la salvarea setărilor.

EN: Fixes for app start and for saving settings.

## Detailed (internal)

- Start-up redirect waits for the root navigator, so Android no longer throws "Attempted to navigate before mounting the Root Layout component" when the activity is recreated (Sentry STORNO-MOBILE-B, 7 users on 1.6.3 to 1.8.0).
- Settings, the selected company, the push token and the dismissed version moved from SecureStore to AsyncStorage, with the old values moved over on first read. Tokens, the biometric switch and the confirmed signing keys stay in SecureStore (Sentry STORNO-MOBILE-9).
