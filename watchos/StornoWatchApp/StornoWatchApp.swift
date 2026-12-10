import SwiftUI

@main
struct StornoWatchApp: App {
    @StateObject private var session = WatchSession.shared

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(session)
                .onOpenURL { url in
                    // Tap on a complication routes here. We currently only
                    // surface today's sales, so any storno-watch:// URL just
                    // requests a fresh snapshot. Expand if we add more screens.
                    session.requestRefresh()
                    _ = url
                }
        }
    }
}
