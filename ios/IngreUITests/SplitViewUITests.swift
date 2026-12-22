import XCTest

/// C.1: on the iPhone simulator the page stays the single phone page, with or without the flag.
final class SplitViewUITests: XCTestCase {
    private func assertPhonePage(_ app: XCUIApplication) {
        XCTAssertTrue(app.staticTexts["Explore"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["Ingredients"].exists)
        XCTAssertTrue(app.staticTexts["Recipes"].exists)
        XCTAssertTrue(app.staticTexts["Extra"].exists)
        XCTAssertFalse(app.otherElements["split-view"].exists)
    }

    func testNoSplitViewByDefault() {
        let app = XCUIApplication()
        app.launch()
        assertPhonePage(app)
    }

    func testTheFlagKeepsThePhonePageOnACompactWidth() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreSplitView", "YES"]
        app.launch()
        assertPhonePage(app)
    }
}
