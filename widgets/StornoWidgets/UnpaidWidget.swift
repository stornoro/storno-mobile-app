import WidgetKit
import SwiftUI

/// Secondary widget focused on receivables — useful for owners chasing payments.
struct UnpaidWidget: Widget {
    let kind: String = "ro.storno.widget.unpaid"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SnapshotProvider()) { entry in
            UnpaidWidgetView(entry: entry)
                .containerBackground(.background, for: .widget)
        }
        .configurationDisplayName("Facturi neincasate")
        .description("Total restanta + numar facturi neincasate.")
        .supportedFamilies([
            .systemSmall,
            .accessoryRectangular,
            .accessoryCircular,
            .accessoryInline,
        ])
    }
}

struct UnpaidWidgetView: View {
    let entry: SnapshotEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        switch family {
        case .systemSmall:           UnpaidSmallView(snapshot: entry.snapshot)
        case .accessoryRectangular:  UnpaidRectangularView(snapshot: entry.snapshot)
        case .accessoryCircular:     UnpaidCircularView(snapshot: entry.snapshot)
        case .accessoryInline:       UnpaidInlineView(snapshot: entry.snapshot)
        default:                     UnpaidSmallView(snapshot: entry.snapshot)
        }
    }
}

#Preview(as: .systemSmall) {
    UnpaidWidget()
} timeline: {
    SnapshotEntry.placeholder
}
