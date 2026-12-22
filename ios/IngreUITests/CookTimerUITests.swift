import XCTest

/// C.3: the cook timer is off by default, and appears with `-IngreCookTimer YES`.
final class CookTimerUITests: XCTestCase {
    func testNoCookTimerByDefault() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["Cook timer"].exists)
        XCTAssertFalse(app.buttons["Start cook timer"].exists)
    }

    func testCookTimerWithFlag() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreCookTimer", "YES"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Cook timer"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Start cook timer"].exists)
        XCTAssertFalse(app.buttons["Stop cook timer"].isEnabled)
    }
}
