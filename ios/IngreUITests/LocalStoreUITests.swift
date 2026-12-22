import XCTest

/// C.8: with `-IngreLocalStore YES`, Extra survives a relaunch; by default it does not.
final class LocalStoreUITests: XCTestCase {
    private func addExtra(_ app: XCUIApplication, _ name: String) {
        let field = app.textFields["Add an extra"]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText(name)
        app.buttons["Add"].tap()
        XCTAssertTrue(app.staticTexts[name].waitForExistence(timeout: 5))
    }

    func testExtraIsForgottenByDefault() {
        let app = XCUIApplication()
        app.launch()
        addExtra(app, "Default foil")
        app.terminate()
        app.launch()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["Default foil"].exists)
    }

    func testExtraSurvivesRelaunchWithFlag() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreLocalStore", "YES"]
        app.launch()
        let name = "Kept \(Int(Date().timeIntervalSince1970))"
        addExtra(app, name)
        app.terminate()
        app.launch()
        XCTAssertTrue(app.staticTexts[name].waitForExistence(timeout: 5))
    }
}
