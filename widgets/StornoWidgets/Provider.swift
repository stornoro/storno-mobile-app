import WidgetKit

struct SnapshotEntry: TimelineEntry {
    let date: Date
    let snapshot: SharedSnapshot

    static let placeholder = SnapshotEntry(date: Date(), snapshot: .placeholder)
}

struct SnapshotProvider: TimelineProvider {
    func placeholder(in context: Context) -> SnapshotEntry {
        .placeholder
    }

    func getSnapshot(in context: Context, completion: @escaping (SnapshotEntry) -> Void) {
        let entry = SnapshotEntry(
            date: Date(),
            snapshot: SharedSnapshotStore.read() ?? .placeholder
        )
        completion(entry)
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SnapshotEntry>) -> Void) {
        // The iOS app calls WidgetCenter.reloadAllTimelines() whenever it
        // writes a fresh snapshot — so we don't need a polling timeline.
        // We still ask the system to refresh after 30 minutes as a safety net
        // in case the user goes a long time without opening the app.
        let entry = SnapshotEntry(
            date: Date(),
            snapshot: SharedSnapshotStore.read() ?? .placeholder
        )
        let nextRefresh = Calendar.current.date(byAdding: .minute, value: 30, to: Date()) ?? Date().addingTimeInterval(1800)
        completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
    }
}
