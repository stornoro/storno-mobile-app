import SwiftUI

struct BrandHeader: View {
    let companyName: String

    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: "infinity")
                .foregroundStyle(.indigo)
                .imageScale(.medium)
            Text(companyName)
                .font(.system(.caption, design: .rounded, weight: .semibold))
                .lineLimit(1)
                .truncationMode(.middle)
            Spacer(minLength: 0)
        }
        .padding(.bottom, 2)
    }
}

#Preview {
    BrandHeader(companyName: "Apex Digital SRL")
}
