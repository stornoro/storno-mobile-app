import SwiftUI

struct SyncFooter: View {
    let isReachable: Bool
    let updatedAt: Date

    var body: some View {
        HStack(spacing: 4) {
            Circle()
                .fill(isReachable ? Color.green : Color.gray)
                .frame(width: 6, height: 6)
            Text(label)
                .font(.system(size: 9, design: .rounded))
                .foregroundStyle(.tertiary)
        }
        .padding(.top, 4)
    }

    private var label: String {
        if isReachable {
            return "Sincronizat \(updatedAt.formatted(.relative(presentation: .named)))"
        }
        return "Cache · \(updatedAt.formatted(.relative(presentation: .named)))"
    }
}

struct SectionHeader: View {
    let title: String

    var body: some View {
        Text(title.uppercased())
            .font(.system(size: 10, weight: .semibold, design: .rounded))
            .foregroundStyle(.secondary)
            .tracking(0.6)
            .padding(.top, 4)
    }
}
