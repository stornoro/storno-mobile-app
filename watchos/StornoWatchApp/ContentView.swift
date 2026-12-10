import SwiftUI

struct ContentView: View {
    @EnvironmentObject private var session: WatchSession

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                if let snapshot = session.snapshot {
                    BrandHeader(companyName: snapshot.companyName)

                    KPICard(
                        label: "Vanzari azi",
                        value: snapshot.salesToday.formattedRON(),
                        delta: snapshot.salesDeltaPct,
                        accent: .indigo
                    )

                    KPICard(
                        label: "Casa de marcat",
                        value: snapshot.cashBalance.formattedRON(),
                        accent: .green
                    )

                    if snapshot.unpaidCount > 0 {
                        KPICard(
                            label: "Neincasate (\(snapshot.unpaidCount))",
                            value: snapshot.unpaidTotal.formattedRON(),
                            accent: .orange
                        )
                    }

                    if let last = snapshot.lastActivity {
                        SectionHeader(title: "Ultima activitate")
                        ActivityRow(item: last)
                    }

                    SyncFooter(
                        isReachable: session.isReachable,
                        updatedAt: snapshot.updatedAt
                    )
                } else {
                    EmptyStateView(isReachable: session.isReachable)
                }
            }
            .padding(.horizontal, 6)
            .padding(.vertical, 4)
        }
        .onAppear { session.requestRefresh() }
    }
}

#Preview {
    ContentView()
        .environmentObject(WatchSession.shared)
}
