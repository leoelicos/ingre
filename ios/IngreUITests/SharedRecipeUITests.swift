import XCTest

/// C.5: shared recipes are off by default, and with `-IngreShareImport YES` a pasted link is queued.
final class SharedRecipeUITests: XCTestCase {
    func testNoSharedRecipesByDefault() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["Shared recipes"].exists)
    }

    func testQueueSharedLinkWithFlag() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreShareImport", "YES"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Shared recipes"].waitForExistence(timeout: 5))
        let field = app.textFields["Paste a shared recipe link"]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText("https://example.com/dahl")
        app.buttons["Add shared link"].tap()
        XCTAssertTrue(app.staticTexts["https://example.com/dahl"].waitForExistence(timeout: 5))
        app.buttons["Remove https://example.com/dahl"].tap()
        XCTAssertTrue(app.staticTexts["No shared recipes waiting."].waitForExistence(timeout: 5))
    }
}
