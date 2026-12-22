import XCTest

/// C.10: expiry reminders are off by default, and with the flag the app asks before requesting permission.
final class ExpiryAlertsUITests: XCTestCase {
    func testNoExpiryRemindersByDefault() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["Expiry reminders"].exists)
    }

    func testExpiryRemindersAskFirst() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreExpiryAlerts", "YES"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Expiry reminders"].waitForExistence(timeout: 5))
        let field = app.textFields["Item name"]
        field.tap()
        field.typeText("Milk")
        app.buttons["Add expiry item"].tap()
        XCTAssertTrue(app.buttons["Remove Milk"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["Allow notifications"].exists)
        app.buttons["Turn on expiry reminders"].tap()
        XCTAssertTrue(app.buttons["Allow notifications"].waitForExistence(timeout: 5))
        app.buttons["Not now"].tap()
        XCTAssertFalse(app.buttons["Allow notifications"].exists)
    }
}
