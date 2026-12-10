import SwiftUI

struct ActivityRow: View {
    let item: SharedActivityItem

    var body: some View {
        HStack(alignment: .top, spacing: 8) {
            Image(systemName: icon)
                .imageScale(.small)
                .foregroundStyle(color)
                .frame(width: 18, height: 18)
                .background(
                    Circle().fill(color.opacity(0.15))
                )

            VStack(alignment: .leading, spacing: 1) {
                Text(item.title)
                    .font(.system(.caption2, design: .rounded, weight: .semibold))
                    .lineLimit(1)
                    .truncationMode(.middle)
                Text(item.subtitle)
                    .font(.system(size: 10, design: .rounded))
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
                Text(timestamp)
                    .font(.system(size: 9, design: .rounded))
                    .foregroundStyle(.tertiary)
            }
            Spacer(minLength: 0)
        }
        .padding(.vertical, 2)
    }

    private var icon: String {
        switch item.kind {
        case .receipt: return "receipt"
        case .refund: return "arrow.uturn.backward"
        case .invoice: return "doc.text"
        case .payment: return "creditcard"
        case .sync: return "arrow.triangle.2.circlepath"
        case .cashMovement: return "banknote"
        }
    }

    private var color: Color {
        switch item.kind {
        case .receipt: return .cyan
        case .refund: return .red
        case .invoice: return .indigo
        case .payment: return .green
        case .sync: return .blue
        case .cashMovement: return .yellow
        }
    }

    private var timestamp: String {
        item.timestamp.formatted(.relative(presentation: .named))
    }
}

#Preview {
    ActivityRow(item: SharedActivityItem(
        id: "1",
        kind: .receipt,
        title: "Bon emis BON-2026-0145",
        subtitle: "Casa 1 · 287,50 RON",
        timestamp: Date().addingTimeInterval(-120)
    ))
    .padding()
}
