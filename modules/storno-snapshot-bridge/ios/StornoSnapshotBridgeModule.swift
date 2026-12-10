import ExpoModulesCore
import Foundation
import UIKit
#if canImport(WidgetKit)
import WidgetKit
#endif
#if canImport(UserNotifications)
import UserNotifications
#endif

private enum AppGroup {
    static let identifier = "group.com.storno.app"
    static let snapshotKey = "ro.storno.shared.snapshot"

    static var defaults: UserDefaults? {
        UserDefaults(suiteName: identifier)
    }
}

public class StornoSnapshotBridgeModule: Module {
    public func definition() -> ModuleDefinition {
        Name("StornoSnapshotBridge")

        /// Writes a JSON snapshot to the App Group and triggers a widget reload.
        /// Returns true on success, false if the App Group entitlement is missing.
        AsyncFunction("setSnapshot") { (json: String) -> Bool in
            guard let defaults = AppGroup.defaults else {
                return false
            }
            guard let data = json.data(using: .utf8) else {
                return false
            }
            defaults.set(data, forKey: AppGroup.snapshotKey)

            #if canImport(WidgetKit)
            DispatchQueue.main.async {
                WidgetCenter.shared.reloadAllTimelines()
            }
            #endif

            return true
        }

        /// Returns the most recently written snapshot as a JSON string.
        /// Useful for debugging from JS.
        AsyncFunction("readSnapshot") { () -> String? in
            guard let data = AppGroup.defaults?.data(forKey: AppGroup.snapshotKey) else {
                return nil
            }
            return String(data: data, encoding: .utf8)
        }

        /// Whether the App Group is reachable. False usually means the
        /// entitlement isn't configured in Apple Developer / Xcode yet.
        AsyncFunction("isAvailable") { () -> Bool in
            AppGroup.defaults != nil
        }

        /// Sets the springboard app-icon badge. Mirrors the backend's
        /// silent-push badge refresh so the icon stays in sync even when
        /// the silent push is throttled or doesn't reach the device.
        AsyncFunction("setBadgeCount") { (count: Int) -> Bool in
            let clamped = max(0, count)
            DispatchQueue.main.async {
                if #available(iOS 16.0, *) {
                    UNUserNotificationCenter.current().setBadgeCount(clamped, withCompletionHandler: nil)
                } else {
                    UIApplication.shared.applicationIconBadgeNumber = clamped
                }
            }
            return true
        }
    }
}
