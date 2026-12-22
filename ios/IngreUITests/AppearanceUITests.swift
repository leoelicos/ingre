import XCTest

/// C.15: the appearance picker only appears with the `-IngreAppearance YES` flag.
final class AppearanceUITests: XCTestCase {
    func testNoPickerByDefault() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["Appearance"].exists)
    }

    func testPickerWithTheFlag() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreAppearance", "YES"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Appearance"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Dark"].exists)
        app.buttons["Dark"].tap()
        XCTAssertTrue(app.buttons["Light"].exists)
    }
}
