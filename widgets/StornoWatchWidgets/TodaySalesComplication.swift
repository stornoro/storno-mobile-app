import WidgetKit
import SwiftUI

struct TodaySalesComplication: Widget {
    let kind: String = "ro.storno.watch.complication.todaySales"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: WatchSnapshotProvider()) { entry in
            ComplicationView(snapshot: entry.snapshot)
                .containerBackground(.background, for: .widget)
        }
        .configurationDisplayName("Vanzari azi")
        .description("Total vanzari + sold casa pentru ziua curenta.")
        .supportedFamilies([
            .accessoryCircular,
            .accessoryRectangular,
            .accessoryCorner,
            .accessoryInline,
        ])
    }
}

struct ComplicationView: View {
    let snapshot: SharedSnapshot
    @Environment(\.widgetFamily) private var family

    var body: some View {
        switch family {
        case .accessoryCircular:    CircularComplication(snapshot: snapshot)
        case .accessoryRectangular: RectangularComplication(snapshot: snapshot)
        case .accessoryCorner:      CornerComplication(snapshot: snapshot)
        case .accessoryInline:      InlineComplication(snapshot: snapshot)
        default:                    InlineComplication(snapshot: snapshot)
        }
    }
}

#Preview(as: .accessoryCircular) {
    TodaySalesComplication()
} timeline: {
    WatchSnapshotEntry.placeholder
}

#Preview(as: .accessoryRectangular) {
    TodaySalesComplication()
} timeline: {
    WatchSnapshotEntry.placeholder
}
