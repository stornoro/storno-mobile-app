import SwiftUI
import WidgetKit

/// 4x2 Home Screen tile: sales + cash + unpaid + last activity.
/// Uses Link per metric column so each region opens a different screen.
/// Empty space falls through to widgetURL → dashboard.
struct MediumSalesView: View {
    let snapshot: SharedSnapshot

    var body: some View {
        content
            .widgetURL(URL(string: "storno:///"))
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Image(systemName: "infinity")
                    .imageScale(.small)
                    .foregroundStyle(.indigo)
                Text(snapshot.companyName)
                    .font(.system(.caption, design: .rounded, weight: .semibold))
                    .lineLimit(1)
                    .truncationMode(.tail)
                    .foregroundStyle(.secondary)
                Spacer()
                Text(snapshot.updatedAt.formatted(.relative(presentation: .named)))
                    .font(.system(size: 9, design: .rounded))
                    .foregroundStyle(.tertiary)
            }

            HStack(alignment: .top, spacing: 12) {
                Link(destination: URL(string: "storno:///")!) {
                    MetricColumn(
                        label: "Vanzari azi",
                        value: snapshot.salesToday.formattedRONCompact(),
                        delta: snapshot.salesDeltaPct,
                        accent: .indigo
                    )
                }
                Link(destination: URL(string: "storno:///menu/reports/cash-register")!) {
                    MetricColumn(
                        label: "Casa de marcat",
                        value: snapshot.cashBalance.formattedRONCompact(),
                        delta: nil,
                        accent: .green
                    )
                }
                if snapshot.unpaidCount > 0 {
                    Link(destination: URL(string: "storno:///invoices?filter=unpaid")!) {
                        MetricColumn(
                            label: "Neincasate (\(snapshot.unpaidCount))",
                            value: snapshot.unpaidTotal.formattedRONCompact(),
                            delta: nil,
                            accent: .orange
                        )
                    }
                }
            }

            Spacer(minLength: 0)

            if let last = snapshot.lastActivity {
                HStack(spacing: 6) {
                    Image(systemName: icon(for: last.kind))
                        .imageScale(.small)
                        .foregroundStyle(color(for: last.kind))
                    VStack(alignment: .leading, spacing: 0) {
                        Text(last.title)
                            .font(.system(.caption2, design: .rounded, weight: .semibold))
                            .lineLimit(1)
                        Text(last.subtitle)
                            .font(.system(size: 9, design: .rounded))
                            .foregroundStyle(.secondary)
                            .lineLimit(1)
                    }
                    Spacer()
                    Text(last.timestamp.formatted(.relative(presentation: .named)))
                        .font(.system(size: 9, design: .rounded))
                        .foregroundStyle(.tertiary)
                }
            }
        }
    }

    private func icon(for kind: SharedActivityItem.Kind) -> String {
        switch kind {
        case .receipt: return "receipt"
        case .refund: return "arrow.uturn.backward"
        case .invoice: return "doc.text"
        case .payment: return "creditcard"
        case .sync: return "arrow.triangle.2.circlepath"
        case .cashMovement: return "banknote"
        }
    }

    private func color(for kind: SharedActivityItem.Kind) -> Color {
        switch kind {
        case .receipt: return .cyan
        case .refund: return .red
        case .invoice: return .indigo
        case .payment: return .green
        case .sync: return .blue
        case .cashMovement: return .yellow
        }
    }
}

struct MetricColumn: View {
    let label: String
    let value: String
    let delta: Double?
    let accent: Color

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(label.uppercased())
                .font(.system(size: 9, weight: .semibold, design: .rounded))
                .tracking(0.4)
                .foregroundStyle(.secondary)
                .lineLimit(1)
            HStack(spacing: 4) {
                Text(value)
                    .font(.system(.callout, design: .rounded, weight: .heavy))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                if let delta, abs(delta) > 0.001 {
                    DeltaPill(value: delta)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
