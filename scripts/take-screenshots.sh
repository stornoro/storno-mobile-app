#!/bin/bash
set -euo pipefail

# ─────────────────────────────────────────────────────────
# Storno — Automated App Store Screenshot Capture
# ─────────────────────────────────────────────────────────
# Prerequisites:
#   1. Maestro CLI installed: curl -Ls 'https://get.maestro.mobile.dev' | bash
#   2. App built & installed on target simulators (or dev client running)
#   3. User is logged in with sample data
#
# Usage:
#   ./scripts/take-screenshots.sh              # iPhone only
#   ./scripts/take-screenshots.sh --ipad       # iPhone + iPad
#   ./scripts/take-screenshots.sh --ipad-only  # iPad only
# ─────────────────────────────────────────────────────────

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
MAESTRO_DIR="$PROJECT_DIR/.maestro"
OUTPUT_BASE="$PROJECT_DIR/screenshots"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Simulator UDIDs (from xcrun simctl list)
IPHONE_UDID="316A76BD-BE4B-4A6C-9E90-E691C6D593E8"  # iPhone 16 Pro Max (6.7")
IPAD_UDID="B62B78A3-A046-4D83-9E3E-A2785F056550"    # iPad Pro 13-inch (M4)

# Parse arguments
RUN_IPHONE=true
RUN_IPAD=false
for arg in "$@"; do
  case $arg in
    --ipad)      RUN_IPAD=true ;;
    --ipad-only) RUN_IPHONE=false; RUN_IPAD=true ;;
    --help|-h)
      echo "Usage: $0 [--ipad] [--ipad-only]"
      echo "  (default)    iPhone 16 Pro Max (6.7\") only"
      echo "  --ipad       iPhone + iPad Pro 13\" (12.9\")"
      echo "  --ipad-only  iPad Pro 13\" only"
      exit 0
      ;;
  esac
done

capture_device() {
  local DEVICE_UDID="$1"
  local DEVICE_NAME="$2"
  local OUTPUT_DIR="$OUTPUT_BASE/${DEVICE_NAME}_$TIMESTAMP"

  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "  Capturing: $DEVICE_NAME"
  echo "  Output:    $OUTPUT_DIR"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

  mkdir -p "$OUTPUT_DIR"

  # Boot simulator if not already booted
  local STATE
  STATE=$(xcrun simctl list devices | grep "$DEVICE_UDID" | grep -o "(Booted)\|(Shutdown)" | tr -d '()')
  if [ "$STATE" = "Shutdown" ]; then
    echo "Booting simulator $DEVICE_NAME..."
    xcrun simctl boot "$DEVICE_UDID"
    sleep 5
  fi

  # Run Maestro flow
  echo "Running screenshot flow..."
  MAESTRO_DRIVER_STARTUP_TIMEOUT=120000 maestro \
    --device "$DEVICE_UDID" \
    test \
    --output "$OUTPUT_DIR" \
    "$MAESTRO_DIR/screenshots.yaml"

  echo ""
  echo "Screenshots saved to: $OUTPUT_DIR"
  ls -la "$OUTPUT_DIR"
}

echo ""
echo "╔═══════════════════════════════════════════════╗"
echo "║  Storno — App Store Screenshot Automation     ║"
echo "╚═══════════════════════════════════════════════╝"

if [ "$RUN_IPHONE" = true ]; then
  capture_device "$IPHONE_UDID" "iphone_6.7"
fi

if [ "$RUN_IPAD" = true ]; then
  capture_device "$IPAD_UDID" "ipad_12.9"
fi

echo ""
echo "Done! Screenshots are in: $OUTPUT_BASE"
echo ""
echo "Required App Store sizes:"
echo "  iPhone 6.7\":  1290 x 2796 px"
echo "  iPad 12.9\":   2048 x 2732 px"
echo ""
echo "Tip: Use a framing tool like screenshots.pro or Figma to add device frames and captions."
