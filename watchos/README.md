# Storno Watch App + iPhone Widgets + Watch Complications

Source-of-truth Swift sources for the watchOS companion app, the iPhone
widget extension, and the watch complications. The Expo plugin
`plugins/withStornoWatchTarget.js` syncs these folders into `ios/` on
every `expo prebuild`.

## Targets

| Folder | Synced to ios/ | Xcode target | Bundle ID |
|--------|----------------|--------------|-----------|
| `watchos/StornoWatchApp/` | `ios/StornoWatchApp/` | watchOS App | `com.storno.app.watchkitapp` |
| `widgets/StornoWidgets/` | `ios/StornoWidgets/` | iOS Widget Extension | `com.storno.app.widgets` |
| `widgets/StornoWatchWidgets/` | `ios/StornoWatchWidgets/` | Watch Widget Extension | `com.storno.app.watchkitapp.widgets` |
| `widgets/Shared/` | `ios/StornoShared/` | (no target — file membership in all four) | — |

All four targets join the App Group **`group.com.storno.app`** so they
read/write the same `SharedSnapshot` Codable.

## Architecture

```
React Native (iPhone app)                     iOS extensions / Apple Watch
─────────────────────────                     ──────────────────────────────
Dashboard stats query                         iPhone Widget Extension
   ↓                                            (Lock Screen + Home Screen)
buildWatchSnapshot(stats)                       reads SharedSnapshotStore.read()
   ↓                                            renders today's sales / cash / unpaid
useWatchSnapshotPublisher (diff)
   ↓                                          Apple Watch app
publishSnapshot(snapshot) →                     WatchSession (WCSession delegate)
   ├── storno-snapshot-bridge.setSnapshot()      ↓
   │     (writes App Group UserDefaults +        SharedSnapshotStore.write()
   │      WidgetCenter.reloadAllTimelines())     ↓
   │                                             ContentView renders
   └── WCSession.updateApplicationContext()
                                                Watch Widget Extension
                                                  reads SharedSnapshotStore
                                                  renders complications
```

The shared `SharedSnapshot` Codable in `widgets/Shared/SharedSnapshot.swift`
is added to every target's File Inspector → Target Membership.

## One-time Xcode setup

The plugin **does not** programmatically create Xcode targets — that's
fragile across Xcode versions. Do this once; afterwards the plugin keeps
sources in sync.

### 1. App Group (Apple Developer + Xcode)

1. Apple Developer → Identifiers → App Groups → register `group.com.storno.app`.
2. In Xcode, on the **iOS app** target → Signing & Capabilities →
   `+ Capability` → App Groups → check `group.com.storno.app`.
3. Repeat for every other target you create below.

### 2. Watch app target

`File → New → Target… → watchOS → App`
- Product Name: `StornoWatchApp`
- Bundle Identifier: `com.storno.app.watchkitapp`
- Interface: SwiftUI, Language: Swift, Include Tests: off
- Allow activating the new scheme.
- Build Settings → `WATCHOS_DEPLOYMENT_TARGET = 10.0`.

### 3. iPhone Widget Extension

`File → New → Target… → iOS → Widget Extension`
- Product Name: `StornoWidgets`
- Bundle Identifier: `com.storno.app.widgets`
- Include Configuration App Intent: off

### 4. Watch Widget Extension (complications)

With the watch app target active in the navigator:
`File → New → Target… → watchOS → Widget Extension`
- Product Name: `StornoWatchWidgets`
- Bundle Identifier: `com.storno.app.watchkitapp.widgets`
- Embed in: **StornoWatchApp** (so it ships with the watch app)

### 5. Frameworks

On the **iOS app** target, add:
- `WatchConnectivity.framework`
- `WidgetKit.framework`

### 6. Shared file membership

Open `ios/StornoShared/SharedSnapshot.swift` (created by this plugin on
first prebuild) and in the **File Inspector → Target Membership**, check
all four boxes:
- iOS app (`Stornoro` or whatever your iOS target is named)
- StornoWatchApp
- StornoWidgets
- StornoWatchWidgets

### 7. Final prebuild

Quit Xcode, then:

```bash
cd mobile
npx expo prebuild --platform ios
```

The plugin overwrites `ios/{StornoWatchApp,StornoWidgets,StornoWatchWidgets,StornoShared}/`
with the source-of-truth files from this repo. Re-open Xcode and build —
the watch app + widgets + complications should run.

## Iterate

- Edit Swift sources in `watchos/` or `widgets/` (NOT in `ios/`).
- Run `npx expo prebuild` to sync into the Xcode project.
- Build & run from Xcode for fast feedback (no need to re-run EAS).
- The `eas-cli build --local` pipeline picks up all targets automatically
  once they exist in the .xcodeproj.

## Apple Developer setup checklist

- [ ] App Group `group.com.storno.app` registered
- [ ] App ID `com.storno.app` has App Group capability enabled
- [ ] App ID `com.storno.app.watchkitapp` created with App Group
- [ ] App ID `com.storno.app.widgets` created with App Group
- [ ] App ID `com.storno.app.watchkitapp.widgets` created with App Group
- [ ] Provisioning profiles refreshed for all four App IDs
- [ ] EAS credentials updated (`eas credentials` → choose iOS → Setup) if
      using cloud-style local builds, or fastlane match resync.
