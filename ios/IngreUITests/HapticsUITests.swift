import XCTest

/// C.16: with the `-IngreHaptics YES` flag, adding an extra still works the same.
final class HapticsUITests: XCTestCase {
    func testAddingAnExtraWorksWithHapticsOn() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreHaptics", "YES"]
        app.launch()
        let field = app.textFields["Add an extra"]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText("Bread")
        app.buttons["Add"].tap()
        XCTAssertTrue(app.staticTexts["Bread"].waitForExistence(timeout: 5))
    }
}
