import WidgetKit
import SwiftUI

struct TodaySalesWidget: Widget {
    let kind: String = "ro.storno.widget.todaySales"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SnapshotProvider()) { entry in
            TodaySalesWidgetView(entry: entry)
                .containerBackground(.background, for: .widget)
        }
        .configurationDisplayName("Vanzari azi")
        .description("Total vanzari + sold casa de marcat pentru ziua curenta.")
        .supportedFamilies([
            .systemSmall,
            .systemMedium,
            .accessoryRectangular,
            .accessoryCircular,
            .accessoryInline,
        ])
    }
}

struct TodaySalesWidgetView: View {
    let entry: SnapshotEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        switch family {
        case .systemSmall:    SmallSalesView(snapshot: entry.snapshot)
        case .systemMedium:   MediumSalesView(snapshot: entry.snapshot)
        case .accessoryRectangular: LockRectangularView(snapshot: entry.snapshot)
        case .accessoryCircular:    LockCircularView(snapshot: entry.snapshot)
        case .accessoryInline:      LockInlineView(snapshot: entry.snapshot)
        default:              SmallSalesView(snapshot: entry.snapshot)
        }
    }
}

#Preview(as: .systemSmall) {
    TodaySalesWidget()
} timeline: {
    SnapshotEntry.placeholder
}

#Preview(as: .systemMedium) {
    TodaySalesWidget()
} timeline: {
    SnapshotEntry.placeholder
}

#Preview(as: .accessoryRectangular) {
    TodaySalesWidget()
} timeline: {
    SnapshotEntry.placeholder
}
