// C.10: local expiry notifications. Works out when each reminder fires; scheduling is in the app.
import Foundation

/// The key of the expiry items kept on the device.
public let expiryItemsKey = "expiryItems"

/// An item with an expiry date.
public struct ExpiryItem: Codable, Equatable, Sendable, Identifiable {
    public let id: String
    public let name: String
    public let expiresOn: Date

    public init(id: String, name: String, expiresOn: Date) {
        self.id = id
        self.name = name
        self.expiresOn = expiresOn
    }
}

/// One local notification to schedule.
public struct ExpiryNotification: Equatable, Sendable {
    public let id: String
    public let title: String
    public let body: String
    public let fireDate: Date

    public init(id: String, title: String, body: String, fireDate: Date) {
        self.id = id
        self.title = title
        self.body = body
        self.fireDate = fireDate
    }
}

/// The hour of the reminder on the day before expiry.
public let expiryReminderHour = 9

/// 09:00 local time on the day before the expiry date.
public func expiryReminderDate(expiresOn: Date, calendar: Calendar = .current) -> Date {
    let day = calendar.startOfDay(for: expiresOn)
    let dayBefore = calendar.date(byAdding: .day, value: -1, to: day) ?? day
    return calendar.date(bySettingHour: expiryReminderHour, minute: 0, second: 0, of: dayBefore) ?? dayBefore
}

/// Reminders still in the future, earliest first.
public func expiryNotificationPlan(
    items: [ExpiryItem],
    now: Date,
    calendar: Calendar = .current
) -> [ExpiryNotification] {
    items
        .map { item in
            ExpiryNotification(
                id: "expiry-\(item.id)",
                title: "\(item.name) expires tomorrow",
                body: "Use it before it expires.",
                fireDate: expiryReminderDate(expiresOn: item.expiresOn, calendar: calendar)
            )
        }
        .filter { $0.fireDate > now }
        .sorted { ($0.fireDate, $0.id) < ($1.fireDate, $1.id) }
}

/// Reads saved expiry items. Missing or unreadable data gives none.
public func decodeExpiryItems(_ data: Data?) -> [ExpiryItem] {
    guard let data, let items = try? JSONDecoder().decode([ExpiryItem].self, from: data) else { return [] }
    return items
}

/// C.10: expiry reminders are off by default; `-IngreExpiryAlerts YES` (UI tests) or the
/// INGRE_EXPIRY_ALERTS condition turns them on.
public func expiryNotificationsEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreExpiryAlerts"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}
