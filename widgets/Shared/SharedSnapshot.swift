// Source-of-truth Codable model + App Group accessor.
//
// Compiled into BOTH the iOS app's native bridge AND the widget extension
// (and the watch widget extension). Keep field names in lockstep with
// mobile/src/lib/watch-sync.ts on the JS side.

import Foundation

public enum SharedAppGroup {
    /// App Group identifier configured in Apple Developer + entitlements.
    /// Must match in: iOS app, widget extension, watch app, watch widget extension.
    public static let identifier = "group.com.storno.app"

    public static let snapshotKey = "ro.storno.shared.snapshot"

    public static var defaults: UserDefaults? {
        UserDefaults(suiteName: identifier)
    }
}

public struct SharedSnapshot: Codable, Equatable {
    public let companyName: String
    public let salesToday: Decimal
    public let salesDeltaPct: Double
    public let cashBalance: Decimal
    public let unpaidTotal: Decimal
    public let unpaidCount: Int
    public let lastActivity: SharedActivityItem?
    public let updatedAt: Date

    public init(
        companyName: String,
        salesToday: Decimal,
        salesDeltaPct: Double,
        cashBalance: Decimal,
        unpaidTotal: Decimal,
        unpaidCount: Int,
        lastActivity: SharedActivityItem?,
        updatedAt: Date
    ) {
        self.companyName = companyName
        self.salesToday = salesToday
        self.salesDeltaPct = salesDeltaPct
        self.cashBalance = cashBalance
        self.unpaidTotal = unpaidTotal
        self.unpaidCount = unpaidCount
        self.lastActivity = lastActivity
        self.updatedAt = updatedAt
    }

    public static let placeholder = SharedSnapshot(
        companyName: "Storno",
        salesToday: 184560,
        salesDeltaPct: 0.18,
        cashBalance: 12450,
        unpaidTotal: 42240,
        unpaidCount: 7,
        lastActivity: SharedActivityItem(
            id: "placeholder",
            kind: .receipt,
            title: "BON-2026-0145",
            subtitle: "Casa 1 · 287,50 RON",
            timestamp: Date().addingTimeInterval(-120)
        ),
        updatedAt: Date()
    )
}

public struct SharedActivityItem: Codable, Equatable, Identifiable {
    public enum Kind: String, Codable {
        case receipt
        case refund
        case invoice
        case payment
        case sync
        case cashMovement
    }

    public let id: String
    public let kind: Kind
    public let title: String
    public let subtitle: String
    public let timestamp: Date

    public init(id: String, kind: Kind, title: String, subtitle: String, timestamp: Date) {
        self.id = id
        self.kind = kind
        self.title = title
        self.subtitle = subtitle
        self.timestamp = timestamp
    }
}

public enum SharedSnapshotStore {
    private static var encoder: JSONEncoder {
        let e = JSONEncoder()
        e.dateEncodingStrategy = .iso8601
        return e
    }

    private static var decoder: JSONDecoder {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        return d
    }

    public static func read() -> SharedSnapshot? {
        guard let data = SharedAppGroup.defaults?.data(forKey: SharedAppGroup.snapshotKey) else {
            return nil
        }
        return try? decoder.decode(SharedSnapshot.self, from: data)
    }

    public static func write(_ snapshot: SharedSnapshot) {
        guard let data = try? encoder.encode(snapshot) else { return }
        SharedAppGroup.defaults?.set(data, forKey: SharedAppGroup.snapshotKey)
    }

    /// Decodes a JSON string published from JS and writes it.
    public static func write(json: String) {
        guard let data = json.data(using: .utf8) else { return }
        guard let snapshot = try? decoder.decode(SharedSnapshot.self, from: data) else { return }
        write(snapshot)
    }
}

extension Decimal {
    /// `184.560 RON` (Romanian thousands separator, no decimals when whole).
    public func formattedRON() -> String {
        let formatter = NumberFormatter()
        formatter.numberStyle = .decimal
        formatter.locale = Locale(identifier: "ro_RO")
        formatter.maximumFractionDigits = 2
        formatter.minimumFractionDigits = 0
        let formatted = formatter.string(from: self as NSDecimalNumber) ?? "0"
        return "\(formatted) RON"
    }

    /// Compact form for tight spaces: 184k, 12,4k, 982 RON.
    public func formattedRONCompact() -> String {
        let abs = (self as NSDecimalNumber).doubleValue
        if abs >= 1_000_000 {
            return String(format: "%.1fM RON", abs / 1_000_000)
        }
        if abs >= 1_000 {
            return String(format: "%.1fk RON", abs / 1_000)
        }
        return formattedRON()
    }
}
