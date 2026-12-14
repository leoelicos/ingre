import XCTest

/// C.19: the first-run flow appears only with the flag, has three steps, and can be skipped.
final class OnboardingUITests: XCTestCase {
    func testNoOnboardingByDefault() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["Step 1 of 3"].exists)
    }

    func testThreeStepsThenThePage() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreOnboarding", "YES", "-IngreOnboardingAlways", "YES"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Step 1 of 3"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Skip"].exists)
        app.buttons["Next"].tap()
        XCTAssertTrue(app.staticTexts["Step 2 of 3"].exists)
        XCTAssertTrue(app.buttons["Skip"].exists)
        app.buttons["Next"].tap()
        XCTAssertTrue(app.staticTexts["Step 3 of 3"].exists)
        app.buttons["Done"].tap()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
    }

    func testSkipGoesStraightToThePage() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreOnboarding", "YES", "-IngreOnboardingAlways", "YES"]
        app.launch()
        XCTAssertTrue(app.buttons["Skip"].waitForExistence(timeout: 5))
        app.buttons["Skip"].tap()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
    }
}
