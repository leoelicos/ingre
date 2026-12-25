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

    /// C.15: a choice is saved, so it is still selected after the app is relaunched.
    func testChoiceIsSavedAcrossLaunches() {
        let app = XCUIApplication()
        // Start from System, whatever an earlier test saved.
        app.launchArguments += ["-IngreAppearance", "YES", "-IngreAppearanceChoice", "system"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Appearance"].waitForExistence(timeout: 5))
        app.buttons["Dark"].tap()
        XCTAssertTrue(app.buttons["Dark"].isSelected)

        app.terminate()
        app.launchArguments = ["-IngreAppearance", "YES"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Appearance"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Dark"].isSelected)

        // Leave System saved and check the reset survives a relaunch too.
        app.buttons["System"].tap()
        app.terminate()
        app.launch()
        XCTAssertTrue(app.staticTexts["Appearance"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["System"].isSelected)
    }
}
