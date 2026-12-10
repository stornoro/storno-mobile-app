import WidgetKit

struct WatchSnapshotEntry: TimelineEntry {
    let date: Date
    let snapshot: SharedSnapshot

    static let placeholder = WatchSnapshotEntry(date: Date(), snapshot: .placeholder)
}

struct WatchSnapshotProvider: TimelineProvider {
    func placeholder(in context: Context) -> WatchSnapshotEntry {
        .placeholder
    }

    func getSnapshot(in context: Context, completion: @escaping (WatchSnapshotEntry) -> Void) {
        completion(WatchSnapshotEntry(
            date: Date(),
            snapshot: SharedSnapshotStore.read() ?? .placeholder
        ))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<WatchSnapshotEntry>) -> Void) {
        let entry = WatchSnapshotEntry(
            date: Date(),
            snapshot: SharedSnapshotStore.read() ?? .placeholder
        )
        // Hourly safety refresh; the watch app calls
        // WidgetCenter.reloadAllTimelines() on every fresh WCSession message.
        let next = Calendar.current.date(byAdding: .hour, value: 1, to: Date()) ?? Date().addingTimeInterval(3600)
        completion(Timeline(entries: [entry], policy: .after(next)))
    }
}
