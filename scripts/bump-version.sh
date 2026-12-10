#!/bin/bash
# Reports the version that will be embedded in the build.
#
# We used to auto-bump here, but that wrote the new version into the EAS
# build sandbox's copy of package.json without persisting back to the repo.
# Result: every production build looked like a bump-from-1.0.1, so the
# version string never advanced and App Store Connect kept rejecting
# submissions as duplicates of the same release train.
#
# Bump package.json's "version" manually before building (and commit it).
# The CFBundleVersion / versionCode is auto-incremented by EAS via
# `autoIncrement: true` in eas.json — that's enough for builds within
# a single version train.

if [ "$EAS_BUILD_PROFILE" != "production" ]; then
  echo "Skipping version check (profile: ${EAS_BUILD_PROFILE:-local})"
  exit 0
fi

CURRENT=$(node -p "require('./package.json').version")
echo "Building version: $CURRENT"
echo "(remember to bump 'version' in package.json before the next release)"
