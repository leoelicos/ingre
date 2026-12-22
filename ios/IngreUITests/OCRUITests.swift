import XCTest

/// C.6: photo text scanning is off by default, and the entry appears with `-IngreOCR YES`.
final class OCRUITests: XCTestCase {
    func testNoScanByDefault() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["Choose a photo to scan"].exists)
    }

    func testScanEntryWithFlag() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreOCR", "YES"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Scan a photo for ingredients"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Choose a photo to scan"].exists)
    }
}
