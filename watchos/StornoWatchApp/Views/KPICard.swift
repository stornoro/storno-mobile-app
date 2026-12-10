import SwiftUI

struct KPICard: View {
    let label: String
    let value: String
    var delta: Double? = nil
    var accent: Color = .indigo

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label.uppercased())
                .font(.system(size: 10, weight: .semibold, design: .rounded))
                .foregroundStyle(.secondary)
                .tracking(0.5)

            HStack(alignment: .lastTextBaseline, spacing: 4) {
                Text(value)
                    .font(.system(.title3, design: .rounded, weight: .bold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)

                if let delta {
                    DeltaBadge(value: delta)
                }
            }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 8)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .fill(accent.opacity(0.12))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(accent.opacity(0.25), lineWidth: 0.5)
        )
    }
}

private struct DeltaBadge: View {
    let value: Double

    var body: some View {
        let positive = value >= 0
        HStack(spacing: 2) {
            Image(systemName: positive ? "arrow.up.right" : "arrow.down.right")
                .imageScale(.small)
            Text(formatted)
                .font(.system(size: 10, weight: .bold, design: .rounded))
        }
        .foregroundStyle(positive ? .green : .red)
        .padding(.horizontal, 5)
        .padding(.vertical, 1)
        .background(
            Capsule().fill((positive ? Color.green : Color.red).opacity(0.18))
        )
    }

    private var formatted: String {
        let pct = value * 100
        let sign = value >= 0 ? "+" : ""
        return "\(sign)\(Int(pct.rounded()))%"
    }
}

#Preview {
    VStack(spacing: 8) {
        KPICard(label: "Vanzari azi", value: "184.560 RON", delta: 0.18, accent: .indigo)
        KPICard(label: "Casa de marcat", value: "12.450 RON", accent: .green)
        KPICard(label: "Neincasate (7)", value: "42.240 RON", delta: -0.04, accent: .orange)
    }
    .padding(8)
}
