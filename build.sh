#!/bin/bash
set -e

export JAVA_HOME="/Library/Java/JavaVirtualMachines/temurin-17.jdk/Contents/Home"

PLATFORM=${1:-both}
BUILD_DIR="./build-output"
mkdir -p "$BUILD_DIR"

build_ios() {
  echo "🔨 Building iOS..."
  npx eas-cli build --platform ios --profile production --local --output "$BUILD_DIR/storno.ipa"
  echo "iOS build: $BUILD_DIR/storno.ipa"
}

build_android() {
  echo "🔨 Building Android (Play Store)..."
  npx eas-cli build --platform android --profile production --local --output "$BUILD_DIR/storno.aab"
  echo "Android build: $BUILD_DIR/storno.aab"
}

build_appgallery() {
  echo "🔨 Building Android (Huawei AppGallery, no GMS)..."
  npx eas-cli build --platform android --profile production-appgallery --local --output "$BUILD_DIR/storno-appgallery.aab"
  echo "AppGallery build: $BUILD_DIR/storno-appgallery.aab"
}

submit_ios() {
  if [ ! -f "$BUILD_DIR/storno.ipa" ]; then
    echo "No iOS build found. Run './build.sh ios' first."
    exit 1
  fi
  echo "Uploading to App Store Connect..."
  xcrun notarytool 2>/dev/null || true
  xcrun altool --upload-app \
    --type ios \
    --file "$BUILD_DIR/storno.ipa" \
    --apiKey "${APP_STORE_API_KEY}" \
    --apiIssuer "${APP_STORE_API_ISSUER}" 2>/dev/null && return

  # Fallback: use Transporter CLI if altool fails
  if command -v iTMSTransporter &>/dev/null; then
    echo "Using Transporter..."
    iTMSTransporter -m upload -f "$BUILD_DIR/storno.ipa" \
      -u "${APPLE_ID}" -p "${APPLE_APP_SPECIFIC_PASSWORD}"
  else
    echo "Opening Transporter app — drag storno.ipa to upload"
    open -a Transporter "$BUILD_DIR/storno.ipa"
  fi
}

submit_android() {
  if [ ! -f "$BUILD_DIR/storno.aab" ]; then
    echo "No Android build found. Run './build.sh android' first."
    exit 1
  fi
  echo "Uploading to Google Play..."
  npx eas-cli submit --platform android --path "$BUILD_DIR/storno.aab"
}

submit_appgallery() {
  if [ ! -f "$BUILD_DIR/storno-appgallery.aab" ]; then
    echo "No AppGallery build found. Run './build.sh appgallery' first."
    exit 1
  fi

  if [ -n "${HUAWEI_AGC_CLIENT_ID}" ] && [ -n "${HUAWEI_AGC_CLIENT_SECRET}" ] && [ -n "${HUAWEI_AGC_APP_ID}" ]; then
    echo "Uploading to AppGallery via fastlane..."
    # macOS system Ruby (2.6) is too old; prefer the Homebrew Ruby bundle if present.
    BUNDLE_BIN="${BUNDLE_BIN:-$(command -v /opt/homebrew/opt/ruby/bin/bundle || command -v bundle)}"
    APPGALLERY_AAB_PATH="$(pwd)/$BUILD_DIR/storno-appgallery.aab" \
      "$BUNDLE_BIN" exec fastlane android upload_appgallery
  else
    echo "AppGallery credentials not set — upload manually:"
    echo "  1. Open https://developer.huawei.com/consumer/en/console"
    echo "  2. Go to AppGallery Connect → My apps → Storno.ro → Distribute → Software packages"
    echo "  3. Upload: $BUILD_DIR/storno-appgallery.aab"
    echo ""
    echo "To automate, export these and re-run:"
    echo "  HUAWEI_AGC_CLIENT_ID, HUAWEI_AGC_CLIENT_SECRET, HUAWEI_AGC_APP_ID"
    echo "  HUAWEI_AGC_SUBMIT_FOR_REVIEW=true   # optional, auto-submits for review"
    if command -v open &>/dev/null; then
      open -R "$BUILD_DIR/storno-appgallery.aab"
    fi
  fi
}

case "$PLATFORM" in
  ios)
    build_ios
    submit_ios
    ;;
  android)
    build_android
    submit_android
    ;;
  appgallery)
    build_appgallery
    submit_appgallery
    ;;
  both)
    build_ios
    build_android
    submit_ios
    submit_android
    ;;
  all)
    build_ios
    build_android
    build_appgallery
    submit_ios
    submit_android
    submit_appgallery
    ;;
  build-ios)
    build_ios
    ;;
  build-android)
    build_android
    ;;
  build-appgallery)
    build_appgallery
    ;;
  build-both)
    build_ios
    build_android
    ;;
  submit-ios)
    submit_ios
    ;;
  submit-android)
    submit_android
    ;;
  submit-appgallery)
    submit_appgallery
    ;;
  submit)
    submit_ios
    submit_android
    ;;
  *)
    echo "Usage: ./build.sh [ios|android|appgallery|both|all|build-ios|build-android|build-appgallery|build-both|submit-ios|submit-android|submit-appgallery|submit]"
    exit 1
    ;;
esac

echo "Done!"
