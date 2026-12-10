# Google Play Production Submission Checklist

## Code Changes (DONE)

- [x] **build.gradle** — Release signing config reads from `STORNO_UPLOAD_*` gradle properties, falls back to debug
- [x] **gradle.properties** — R8 minification (`android.enableMinifyInReleaseBuilds=true`) and resource shrinking enabled
- [x] **AndroidManifest.xml** — Permissions cleaned up: `RECORD_AUDIO` removed, `maxSdkVersion` caps on deprecated permissions
- [x] **proguard-rules.pro** — Production-ready R8 rules for OkHttp, Sentry NDK, Google Sign-In, Passkeys, Hermes
- [x] **EAS config** — Production profile with `autoIncrement`, service account key path, `internal` track
- [x] **Fastlane** — Metadata directories created for `ro` and `en-US` with screenshot folders
- [x] **Store metadata** — Title, short description, full description, and changelogs for both languages

---

## Manual Steps Required

### 1. Generate Upload Keystore

```bash
keytool -genkeypair -v \
  -storetype JKS \
  -keyalg RSA -keysize 2048 \
  -validity 10000 \
  -storepass YOUR_STORE_PASSWORD \
  -keypass YOUR_KEY_PASSWORD \
  -alias storno-upload \
  -keystore storno-upload.keystore \
  -dname "CN=Storno.ro, OU=Mobile, O=Your Company, L=City, ST=State, C=RO"
```

Store the keystore safely (do NOT commit to git). Save the passwords securely.

For **local builds**, add to `~/.gradle/gradle.properties`:
```properties
STORNO_UPLOAD_STORE_FILE=/absolute/path/to/storno-upload.keystore
STORNO_UPLOAD_STORE_PASSWORD=your_store_password
STORNO_UPLOAD_KEY_ALIAS=storno-upload
STORNO_UPLOAD_KEY_PASSWORD=your_key_password
```

For **EAS builds**, the keystore is managed automatically by EAS — it will prompt you to generate or upload one on first production build.

### 2. Google Play Console Setup

- [ ] Create app in [Google Play Console](https://play.google.com/console)
- [ ] Set up store listing:
  - App name: `Storno.ro`
  - Category: **Business**
  - Contact email: `contact@storno.ro`
  - Privacy policy URL: `https://storno.ro/confidentialitate`
- [ ] Complete **Content Rating** questionnaire (IARC)
  - Select: No violence, no sexual content, no gambling, no drugs
  - Expected rating: Everyone / PEGI 3
- [ ] Complete **Data Safety** form (see `APP_STORE_METADATA.md` for declarations)
  - Data encrypted in transit: Yes
  - Account deletion mechanism: Yes
  - Not directed at children: Yes
- [ ] Set **Target audience**: 18+ (business users)
- [ ] Set **Pricing**: Free (or your pricing model)

### 3. Google Play Service Account (for Fastlane/EAS Submit)

- [ ] Go to Google Play Console > Setup > API access
- [ ] Create or link a Google Cloud service account
- [ ] Grant **Release manager** permissions to the service account
- [ ] Download the JSON key → save to `mobile/fastlane/google-play-key.json`
- [ ] This file is gitignored — never commit it

### 4. Screenshots

At least 2 phone screenshots are required (up to 8 recommended).

**Automated approach** (using Maestro):
```bash
# Run the app on an emulator with sample data
# Then run the Maestro screenshot flow:
cd mobile
maestro test .maestro/screenshots.yaml
```

**Manual approach:**
- Take screenshots on a Pixel 6/7 emulator or device
- Minimum size: 320px, max: 3840px
- Aspect ratio: 16:9 (portrait) recommended

Place screenshots in:
- `fastlane/metadata/android/ro/images/phoneScreenshots/1.png` ... `8.png`
- `fastlane/metadata/android/en-US/images/phoneScreenshots/1.png` ... `8.png`

Optional: Feature graphic (1024x500px) in `images/featureGraphic.png`

### 5. Build & Submit

**Option A: EAS (recommended)**
```bash
# Build production AAB + auto-submit to internal track
npm run build:submit:android
```

EAS will:
1. Build the AAB in the cloud
2. Auto-increment the version code
3. Submit to Google Play internal testing track

**Option B: Local build + manual upload**
```bash
# Set keystore properties in ~/.gradle/gradle.properties first
npm run prebuild:android
npm run build:android:local
# Upload the AAB from android/app/build/outputs/bundle/release/
```

**Option C: Upload metadata via Fastlane**
```bash
npm run gplay:metadata      # Upload title, descriptions
npm run gplay:screenshots   # Upload screenshots
npm run gplay:all           # Upload everything
```

### 6. Release Progression

1. **Internal testing** — Submit to internal track (configured in `eas.json`)
2. Test on physical devices
3. **Closed testing** — Expand to a small group of testers
4. **Open testing** — Optional wider beta
5. **Production** — Promote to production release

In Google Play Console:
- Go to Release > Testing > Internal testing
- Create a new release with the uploaded AAB
- Review and roll out
- After testing, promote to Production

---

## Post-Launch

- [ ] Monitor Sentry for crash reports
- [ ] Respond to Play Console pre-launch report findings
- [ ] Monitor Android vitals (ANR rate, crash rate)
- [ ] Set up Play Console alerts for reviews
