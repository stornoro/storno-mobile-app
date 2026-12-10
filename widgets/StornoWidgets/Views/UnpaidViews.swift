import SwiftUI
import WidgetKit

struct UnpaidSmallView: View {
    let snapshot: SharedSnapshot

    var body: some View {
        content
            .widgetURL(URL(string: "storno:///invoices?filter=unpaid"))
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 4) {
                Image(systemName: "exclamationmark.triangle.fill")
                    .imageScale(.small)
                    .foregroundStyle(.orange)
                Text("NEINCASATE")
                    .font(.system(size: 10, weight: .semibold, design: .rounded))
                    .tracking(0.5)
                    .foregroundStyle(.secondary)
                Spacer(minLength: 0)
            }

            Text(snapshot.unpaidTotal.formattedRONCompact())
                .font(.system(.title, design: .rounded, weight: .heavy))
                .lineLimit(1)
                .minimumScaleFactor(0.6)

            Text("\(snapshot.unpaidCount) facturi")
                .font(.system(.caption, design: .rounded, weight: .semibold))
                .foregroundStyle(.secondary)

            Spacer(minLength: 0)

            Text(snapshot.companyName)
                .font(.system(size: 10, design: .rounded))
                .foregroundStyle(.tertiary)
                .lineLimit(1)
                .truncationMode(.tail)
        }
    }
}

struct UnpaidRectangularView: View {
    let snapshot: SharedSnapshot

    var body: some View {
        content
            .widgetURL(URL(string: "storno:///invoices?filter=unpaid"))
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 4) {
                Image(systemName: "exclamationmark.triangle.fill")
                    .imageScale(.small)
                Text("Neincasate")
                    .font(.system(.caption2, design: .rounded, weight: .semibold))
                    .textCase(.uppercase)
                Spacer(minLength: 0)
                Text("\(snapshot.unpaidCount)")
                    .font(.system(.caption2, design: .rounded, weight: .heavy))
            }
            .foregroundStyle(.secondary)

            Text(snapshot.unpaidTotal.formattedRONCompact())
                .font(.system(.title2, design: .rounded, weight: .heavy))
                .lineLimit(1)
                .minimumScaleFactor(0.6)

            Text(snapshot.companyName)
                .font(.system(.caption2, design: .rounded))
                .foregroundStyle(.secondary)
                .lineLimit(1)
        }
    }
}

struct UnpaidCircularView: View {
    let snapshot: SharedSnapshot

    var body: some View {
        VStack(spacing: 0) {
            Image(systemName: "exclamationmark")
                .font(.system(size: 12, weight: .heavy))
            Text("\(snapshot.unpaidCount)")
                .font(.system(.body, design: .rounded, weight: .heavy))
        }
        .widgetAccentable()
        .widgetURL(URL(string: "storno:///invoices?filter=unpaid"))
    }
}

struct UnpaidInlineView: View {
    let snapshot: SharedSnapshot

    var body: some View {
        Text("Neincasate: \(snapshot.unpaidTotal.formattedRONCompact()) (\(snapshot.unpaidCount))")
    }
}
