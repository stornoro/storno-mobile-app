// @ts-check
/**
 * Expo config plugin that integrates the SwiftUI watch app and WidgetKit
 * extensions (iPhone widgets + watch complications) into the iOS native
 * project on `expo prebuild`.
 *
 * What this plugin does (idempotent, runs every prebuild):
 *   1. Copies source-of-truth Swift sources into ios/:
 *        watchos/StornoWatchApp/        → ios/StornoWatchApp/
 *        widgets/StornoWidgets/         → ios/StornoWidgets/
 *        widgets/StornoWatchWidgets/    → ios/StornoWatchWidgets/
 *        widgets/Shared/                → ios/StornoShared/   (compiled into all four targets)
 *   2. Verifies the corresponding Xcode targets are registered in the
 *      .xcodeproj. Logs a clear setup message if any are missing.
 *
 * What this plugin DOESN'T do:
 *   - Programmatically create the Xcode targets. That is a one-time manual
 *     step in Xcode — see watchos/README.md. Once the targets exist, this
 *     plugin keeps their sources in sync.
 *
 * Why this split: programmatically editing the .xcodeproj for watchOS +
 * widget extensions is fragile across Xcode versions. Keeping the targets
 * as a one-time manual step + automating source sync is the practical
 * compromise.
 */

const fs = require('fs')
const path = require('path')
const { withDangerousMod } = require('@expo/config-plugins')

const PROJECT_NAME = 'Stornoro'

/** @type {Array<{src: string, dest: string, label: string}>} */
const SYNC_PAIRS = [
  { src: 'watchos/StornoWatchApp', dest: 'StornoWatchApp', label: 'Watch app' },
  { src: 'widgets/StornoWidgets', dest: 'StornoWidgets', label: 'iPhone widgets' },
  { src: 'widgets/StornoWatchWidgets', dest: 'StornoWatchWidgets', label: 'Watch complications' },
  { src: 'widgets/Shared', dest: 'StornoShared', label: 'Shared (App Group + model)' },
]

/** @param {string[]} missing */
const MANUAL_SETUP = (missing) => `
[33m[withStornoWatchTarget][0m One or more native targets aren't in the Xcode project yet:
${missing.map((m) => `  - ${m}`).join('\n')}

One-time setup (do this once, then this plugin keeps sources in sync):

  1. Configure App Group "group.com.storno.app" in your Apple Developer
     account, then enable it on the iOS app's Signing & Capabilities tab.

  2. In Xcode, add four targets (File → New → Target):
       a) watchOS App: Product Name "StornoWatchApp",
          Bundle ID "com.storno.app.watchkitapp", Interface SwiftUI
       b) iOS Widget Extension: Product Name "StornoWidgets",
          Bundle ID "com.storno.app.widgets"
       c) Watch Widget Extension (under the watch app target):
          Product Name "StornoWatchWidgets",
          Bundle ID "com.storno.app.watchkitapp.widgets"

  3. Add WatchConnectivity.framework to the iOS app target.

  4. Make every target a member of the App Group "group.com.storno.app"
     (Signing & Capabilities → + Capability → App Groups).

  5. Add ios/StornoShared/SharedSnapshot.swift to the Target Membership of:
       - iOS app
       - StornoWidgets
       - StornoWatchApp
       - StornoWatchWidgets

  6. Quit Xcode and run \`npx expo prebuild\` once more — this plugin will
     overwrite ios/{target}/ folders with the source-of-truth Swift files.

After this, every prebuild keeps the four target folders aligned with
mobile/{watchos,widgets}/.
`

/**
 * @param {string} src
 * @param {string} dest
 */
function copyDirectory(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

/**
 * @param {string} iosRoot
 * @param {string} projectName
 * @param {string} targetName
 */
function projectHasTarget(iosRoot, projectName, targetName) {
  const pbxproj = path.join(iosRoot, `${projectName}.xcodeproj`, 'project.pbxproj')
  if (!fs.existsSync(pbxproj)) return false
  const contents = fs.readFileSync(pbxproj, 'utf8')
  return contents.includes(targetName)
}

/** @param {import('@expo/config-plugins').ExportedConfig} config */
const withStornoWatchTarget = (config) =>
  withDangerousMod(config, [
    'ios',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot
      const iosRoot = modConfig.modRequest.platformProjectRoot
      const missing = []

      for (const pair of SYNC_PAIRS) {
        const sourceDir = path.join(projectRoot, pair.src)
        const destDir = path.join(iosRoot, pair.dest)

        if (!fs.existsSync(sourceDir)) {
          console.warn(
            `[withStornoWatchTarget] Skipping ${pair.label}: source missing at ${sourceDir}`
          )
          continue
        }

        copyDirectory(sourceDir, destDir)
        console.log(
          `[withStornoWatchTarget] Synced ${pair.src} → ios/${pair.dest} (${pair.label})`
        )

        // The shared folder isn't a target itself, just a folder of files
        // added to multiple targets — skip the target check for it.
        if (pair.dest !== 'StornoShared') {
          if (!projectHasTarget(iosRoot, PROJECT_NAME, pair.dest)) {
            missing.push(`${pair.dest} (${pair.label})`)
          }
        }
      }

      if (missing.length > 0) {
        console.warn(MANUAL_SETUP(missing))
      }

      return modConfig
    },
  ])

module.exports = withStornoWatchTarget
