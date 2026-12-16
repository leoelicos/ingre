import XCTest
@testable import IngreCore

/// C.10: when to send the local expiry reminder.
final class ExpiryNotificationTests: XCTestCase {
    var calendar: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "Australia/Sydney")!
        return c
    }()

    func date(_ y: Int, _ m: Int, _ d: Int, _ h: Int = 0, _ min: Int = 0) -> Date {
        calendar.date(from: DateComponents(year: y, month: m, day: d, hour: h, minute: min))!
    }

    func testReminderIsTheDayBeforeAtNine() {
        let fire = expiryReminderDate(expiresOn: date(2026, 12, 20), calendar: calendar)
        XCTAssertEqual(fire, date(2026, 12, 19, 9))
    }

    func testReminderAcrossMonthBoundary() {
        XCTAssertEqual(expiryReminderDate(expiresOn: date(2027, 1, 1, 15), calendar: calendar), date(2026, 12, 31, 9))
    }

    func testPlanSkipsPastRemindersAndSorts() {
        let items = [
            ExpiryItem(id: "b", name: "Milk", expiresOn: date(2026, 12, 25)),
            ExpiryItem(id: "a", name: "Yoghurt", expiresOn: date(2026, 12, 20)),
            ExpiryItem(id: "c", name: "Old bread", expiresOn: date(2026, 12, 10)),
        ]
        let plan = expiryNotificationPlan(items: items, now: date(2026, 12, 15), calendar: calendar)
        XCTAssertEqual(plan.map(\.id), ["expiry-a", "expiry-b"])
        XCTAssertEqual(plan.first?.fireDate, date(2026, 12, 19, 9))
        XCTAssertEqual(plan.first?.title, "Yoghurt expires tomorrow")
        XCTAssertEqual(plan.first?.body, "Use it before it expires.")
    }

    func testPlanEmpty() {
        XCTAssertEqual(expiryNotificationPlan(items: [], now: date(2026, 12, 15), calendar: calendar), [])
    }

    func testItemsRoundTrip() throws {
        let items = [ExpiryItem(id: "a", name: "Milk", expiresOn: date(2026, 12, 20))]
        let data = try JSONEncoder().encode(items)
        XCTAssertEqual(decodeExpiryItems(data), items)
        XCTAssertEqual(decodeExpiryItems(nil), [])
        XCTAssertEqual(decodeExpiryItems(Data("bad".utf8)), [])
    }

    func testFlagOffByDefault() {
        XCTAssertFalse(expiryNotificationsEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(expiryNotificationsEnabled(arguments: ["Ingre", "-IngreExpiryAlerts"]))
        XCTAssertFalse(expiryNotificationsEnabled(arguments: ["Ingre", "-IngreExpiryAlerts", "NO"]))
        XCTAssertTrue(expiryNotificationsEnabled(arguments: ["Ingre", "-IngreExpiryAlerts", "YES"]))
        XCTAssertTrue(expiryNotificationsEnabled(arguments: [], compiledIn: true))
    }
}
