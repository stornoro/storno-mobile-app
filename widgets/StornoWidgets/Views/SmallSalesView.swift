import SwiftUI
import WidgetKit

/// 2x2 Home Screen tile: today's sales as the headline + cash balance secondary.
struct SmallSalesView: View {
    let snapshot: SharedSnapshot

    var body: some View {
        content
            .widgetURL(URL(string: "storno:///"))
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 4) {
                Image(systemName: "infinity")
                    .imageScale(.small)
                    .foregroundStyle(.indigo)
                Text(snapshot.companyName)
                    .font(.system(.caption2, design: .rounded, weight: .semibold))
                    .lineLimit(1)
                    .truncationMode(.tail)
                    .foregroundStyle(.secondary)
                Spacer(minLength: 0)
            }

            VStack(alignment: .leading, spacing: 0) {
                Text("VANZARI AZI")
                    .font(.system(size: 9, weight: .semibold, design: .rounded))
                    .tracking(0.5)
                    .foregroundStyle(.secondary)

                Text(snapshot.salesToday.formattedRONCompact())
                    .font(.system(.title2, design: .rounded, weight: .heavy))
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)

                if abs(snapshot.salesDeltaPct) > 0.001 {
                    DeltaPill(value: snapshot.salesDeltaPct)
                        .padding(.top, 2)
                }
            }

            Spacer(minLength: 0)

            HStack(alignment: .lastTextBaseline) {
                VStack(alignment: .leading, spacing: 0) {
                    Text("CASA")
                        .font(.system(size: 8, weight: .semibold, design: .rounded))
                        .tracking(0.5)
                        .foregroundStyle(.secondary)
                    Text(snapshot.cashBalance.formattedRONCompact())
                        .font(.system(.caption, design: .rounded, weight: .semibold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                }
                Spacer(minLength: 0)
            }
        }
    }
}

struct DeltaPill: View {
    let value: Double

    var body: some View {
        let positive = value >= 0
        HStack(spacing: 1) {
            Image(systemName: positive ? "arrow.up.right" : "arrow.down.right")
                .imageScale(.small)
            Text("\(value >= 0 ? "+" : "")\(Int((value * 100).rounded()))%")
                .font(.system(size: 10, weight: .bold, design: .rounded))
        }
        .foregroundStyle(positive ? .green : .red)
        .padding(.horizontal, 5)
        .padding(.vertical, 1)
        .background(
            Capsule().fill((positive ? Color.green : Color.red).opacity(0.18))
        )
    }
}
