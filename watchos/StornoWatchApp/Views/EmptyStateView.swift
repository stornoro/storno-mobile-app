import SwiftUI

struct EmptyStateView: View {
    let isReachable: Bool

    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: isReachable ? "iphone.gen3" : "iphone.slash")
                .font(.system(size: 28))
                .foregroundStyle(.secondary)
            Text(isReachable ? "Se sincronizeaza..." : "Deschide Storno pe iPhone")
                .font(.system(.caption, design: .rounded))
                .multilineTextAlignment(.center)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 24)
    }
}

#Preview {
    EmptyStateView(isReachable: false)
}
