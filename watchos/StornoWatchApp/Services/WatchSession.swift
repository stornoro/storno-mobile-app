import Foundation
import WatchConnectivity
#if canImport(WidgetKit)
import WidgetKit
#endif

/// Receives snapshots from the iPhone and persists them in the App Group
/// so both the watch app's main view and any watch complications see the
/// same data.
@MainActor
final class WatchSession: NSObject, ObservableObject {
    static let shared = WatchSession()

    @Published var snapshot: SharedSnapshot?
    @Published var isReachable: Bool = false
    @Published var lastError: String?

    private override init() {
        super.init()
        snapshot = SharedSnapshotStore.read()
        if WCSession.isSupported() {
            let session = WCSession.default
            session.delegate = self
            session.activate()
        }
    }

    fileprivate func apply(_ message: [String: Any]) {
        let json: String? = (message["snapshot"] as? String) ?? {
            if let data = message["snapshot"] as? Data {
                return String(data: data, encoding: .utf8)
            }
            return nil
        }()
        guard let json else { return }
        SharedSnapshotStore.write(json: json)
        snapshot = SharedSnapshotStore.read()
        reloadComplications()
    }

    private func reloadComplications() {
        #if canImport(WidgetKit)
        WidgetCenter.shared.reloadAllTimelines()
        #endif
    }

    /// Ask the iPhone for a fresh snapshot. Used when the watch app is opened.
    func requestRefresh() {
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        guard session.activationState == .activated, session.isReachable else { return }
        session.sendMessage(["request": "snapshot"], replyHandler: { [weak self] reply in
            Task { @MainActor in
                self?.apply(reply)
            }
        }, errorHandler: { [weak self] error in
            Task { @MainActor in
                self?.lastError = error.localizedDescription
            }
        })
    }
}

extension WatchSession: WCSessionDelegate {
    nonisolated func session(_ session: WCSession,
                             activationDidCompleteWith activationState: WCSessionActivationState,
                             error: Error?) {
        let reachable = session.isReachable
        let err = error?.localizedDescription
        Task { @MainActor in
            self.isReachable = reachable
            if let err { self.lastError = err }
        }
    }

    nonisolated func sessionReachabilityDidChange(_ session: WCSession) {
        let reachable = session.isReachable
        Task { @MainActor in
            self.isReachable = reachable
        }
    }

    nonisolated func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        Task { @MainActor in
            self.apply(message)
        }
    }

    nonisolated func session(_ session: WCSession,
                             didReceiveApplicationContext applicationContext: [String: Any]) {
        Task { @MainActor in
            self.apply(applicationContext)
        }
    }

    nonisolated func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
        Task { @MainActor in
            self.apply(userInfo)
        }
    }
}
