import XCTest

/// C.9: the app still opens normally with and without the Siri flag.
final class SiriUITests: XCTestCase {
    func testOpensWithoutFlag() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
    }

    func testOpensWithFlag() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreSiri", "YES"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
    }
}
