import Foundation
import IngreCore
import SwiftUI
import UserNotifications

/// C.10: schedules local expiry reminders. No remote push.
enum ExpiryNotificationScheduler {
    static func loadItems() -> [ExpiryItem] {
        decodeExpiryItems(UserDefaults.standard.data(forKey: expiryItemsKey))
    }

    static func saveItems(_ items: [ExpiryItem]) {
        if let data = try? JSONEncoder().encode(items) {
            UserDefaults.standard.set(data, forKey: expiryItemsKey)
        }
    }

    /// Asks iOS for permission. Called only after the person agrees in the app.
    static func requestPermission() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false
    }

    /// Replaces this feature's pending reminders with the current plan.
    static func reschedule(items: [ExpiryItem], now: Date = Date()) async {
        let center = UNUserNotificationCenter.current()
        let pending = await center.pendingNotificationRequests().map(\.identifier).filter { $0.hasPrefix("expiry-") }
        center.removePendingNotificationRequests(withIdentifiers: pending)
        for planned in expiryNotificationPlan(items: items, now: now) {
            let content = UNMutableNotificationContent()
            content.title = planned.title
            content.body = planned.body
            let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: planned.fireDate)
            let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)
            try? await center.add(UNNotificationRequest(identifier: planned.id, content: content, trigger: trigger))
        }
    }
}

/// C.10: shown only with the expiry alerts flag. Add items with an expiry date; reminders are local.
struct ExpiryAlertsSection: View {
    @State private var items = ExpiryNotificationScheduler.loadItems()
    @State private var name = ""
    @State private var expiresOn = Date()
    @State private var askPermission = false
    @State private var allowed = false
    @State private var status = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Expiry reminders").font(.title2).accessibilityAddTraits(.isHeader)
            TextField("Item name", text: $name)
                .accessibilityLabel("Item name")
                .frame(minHeight: 44)
            DatePicker("Expires on", selection: $expiresOn, displayedComponents: .date)
                .frame(minHeight: 44)
            Button("Add expiry item") {
                let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
                guard !clean.isEmpty else { return }
                items.append(ExpiryItem(id: UUID().uuidString, name: clean, expiresOn: expiresOn))
                ExpiryNotificationScheduler.saveItems(items)
                name = ""
                if allowed { Task { await ExpiryNotificationScheduler.reschedule(items: items) } }
            }
            .frame(minHeight: 44)
            ForEach(items) { item in
                AdaptiveRow {
                    Text("\(item.name), expires \(item.expiresOn.formatted(date: .abbreviated, time: .omitted))")
                    Spacer()
                    Button("Remove \(item.name)") {
                        items.removeAll { $0.id == item.id }
                        ExpiryNotificationScheduler.saveItems(items)
                        if allowed { Task { await ExpiryNotificationScheduler.reschedule(items: items) } }
                    }
                    .frame(minHeight: 44)
                }
            }
            if !allowed && !askPermission {
                Button("Turn on expiry reminders") { askPermission = true }
                    .frame(minHeight: 44)
            }
            if askPermission {
                Text("Allow notifications? INGRE will remind you at 9:00 the day before an item expires. Reminders stay on this device.")
                AdaptiveRow {
                    Button("Allow notifications") {
                        askPermission = false
                        Task {
                            allowed = await ExpiryNotificationScheduler.requestPermission()
                            if allowed {
                                await ExpiryNotificationScheduler.reschedule(items: items)
                                status = "Expiry reminders are on."
                            } else {
                                status = "Notifications not allowed. Your items are still listed here."
                            }
                        }
                    }
                    .frame(minHeight: 44)
                    Button("Not now") { askPermission = false }
                        .frame(minHeight: 44)
                }
            }
            if !status.isEmpty {
                Text(status)
            }
        }
        .announcesStatusChanges(of: status)
    }
}
