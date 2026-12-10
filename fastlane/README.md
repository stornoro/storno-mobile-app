fastlane documentation
----

# Installation

Make sure you have the latest version of the Xcode command line tools installed:

```sh
xcode-select --install
```

For _fastlane_ installation instructions, see [Installing _fastlane_](https://docs.fastlane.tools/#installing-fastlane)

# Available Actions

## Android

### android upload_metadata

```sh
[bundle exec] fastlane android upload_metadata
```

Upload metadata (title, descriptions) to Google Play Console

### android upload_screenshots

```sh
[bundle exec] fastlane android upload_screenshots
```

Upload screenshots to Google Play Console

### android upload_all

```sh
[bundle exec] fastlane android upload_all
```

Upload everything (metadata + screenshots) to Google Play Console

### android upload_appgallery

```sh
[bundle exec] fastlane android upload_appgallery
```

Upload AAB to Huawei AppGallery (env: HUAWEI_AGC_CLIENT_ID, HUAWEI_AGC_CLIENT_SECRET, HUAWEI_AGC_APP_ID; optional HUAWEI_AGC_SUBMIT_FOR_REVIEW=true)

----


## iOS

### ios release

```sh
[bundle exec] fastlane ios release
```

Submit the build already uploaded to App Store Connect (by `eas submit`) for App Review and release it automatically once approved. Env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (.p8). Options: version (default: package.json), build (default: latest processed build of that version)

----

This README.md is auto-generated and will be re-generated every time [_fastlane_](https://fastlane.tools) is run.

More information about _fastlane_ can be found on [fastlane.tools](https://fastlane.tools).

The documentation of _fastlane_ can be found on [docs.fastlane.tools](https://docs.fastlane.tools).
