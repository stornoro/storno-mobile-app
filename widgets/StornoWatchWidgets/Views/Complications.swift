import SwiftUI
import WidgetKit

struct CircularComplication: View {
    let snapshot: SharedSnapshot

    var body: some View {
        content
            .widgetURL(URL(string: "storno-watch://sales"))
    }

    private var content: some View {
        let progress = min(abs(snapshot.salesDeltaPct), 1.0)
        return ZStack {
            Circle()
                .stroke(.secondary.opacity(0.3), lineWidth: 4)
            Circle()
                .trim(from: 0, to: progress)
                .stroke(snapshot.salesDeltaPct >= 0 ? Color.green : Color.red,
                        style: StrokeStyle(lineWidth: 4, lineCap: .round))
                .rotationEffect(.degrees(-90))
            VStack(spacing: 0) {
                Text(salesShort)
                    .font(.system(.body, design: .rounded, weight: .heavy))
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                Text("RON")
                    .font(.system(size: 8, design: .rounded))
                    .foregroundStyle(.secondary)
            }
        }
        .widgetAccentable()
    }

    private var salesShort: String {
        let v = (snapshot.salesToday as NSDecimalNumber).doubleValue
        if v >= 1_000_000 { return String(format: "%.1fM", v / 1_000_000) }
        if v >= 1_000 { return String(format: "%.0fk", v / 1_000) }
        return String(format: "%.0f", v)
    }
}

struct RectangularComplication: View {
    let snapshot: SharedSnapshot

    var body: some View {
        content
            .widgetURL(URL(string: "storno-watch://sales"))
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 4) {
                Image(systemName: "infinity")
                    .imageScale(.small)
                Text("Vanzari azi")
                    .font(.system(.caption2, design: .rounded, weight: .semibold))
                    .textCase(.uppercase)
                Spacer(minLength: 0)
                if abs(snapshot.salesDeltaPct) > 0.001 {
                    Text("\(snapshot.salesDeltaPct >= 0 ? "+" : "")\(Int((snapshot.salesDeltaPct * 100).rounded()))%")
                        .font(.system(size: 10, weight: .heavy, design: .rounded))
                }
            }
            .foregroundStyle(.secondary)

            Text(snapshot.salesToday.formattedRONCompact())
                .font(.system(.title3, design: .rounded, weight: .heavy))
                .lineLimit(1)
                .minimumScaleFactor(0.6)

            HStack(spacing: 4) {
                Text("Casa: \(snapshot.cashBalance.formattedRONCompact())")
                    .font(.system(size: 10, design: .rounded))
                Spacer(minLength: 0)
                if snapshot.unpaidCount > 0 {
                    Text("\(snapshot.unpaidCount) neincasate")
                        .font(.system(size: 10, design: .rounded, weight: .semibold))
                        .foregroundStyle(.orange)
                }
            }
        }
    }
}

struct CornerComplication: View {
    let snapshot: SharedSnapshot

    var body: some View {
        Text(snapshot.salesToday.formattedRONCompact())
            .font(.system(.body, design: .rounded, weight: .heavy))
            .widgetCurvesContent()
            .widgetLabel {
                let pct = Int((snapshot.salesDeltaPct * 100).rounded())
                let direction = snapshot.salesDeltaPct >= 0 ? "+" : ""
                Text(abs(snapshot.salesDeltaPct) > 0.001 ? "Azi \(direction)\(pct)%" : "Vanzari azi")
            }
    }
}

struct InlineComplication: View {
    let snapshot: SharedSnapshot

    var body: some View {
        let direction = snapshot.salesDeltaPct >= 0 ? "↑" : "↓"
        let pct = Int(abs(snapshot.salesDeltaPct * 100).rounded())
        let suffix = abs(snapshot.salesDeltaPct) > 0.001 ? " \(direction)\(pct)%" : ""
        Text("Storno \(snapshot.salesToday.formattedRONCompact())\(suffix)")
    }
}
