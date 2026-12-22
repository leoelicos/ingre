import XCTest

/// C.7: barcode lookup is off by default, and with `-IngreBarcode YES` the camera is only offered after asking.
final class BarcodeUITests: XCTestCase {
    func testNoBarcodeByDefault() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["Barcode lookup"].exists)
    }

    func testBarcodeWithFlagAsksBeforeCamera() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreBarcode", "YES"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Barcode lookup"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.textFields["Type a barcode"].exists)
        XCTAssertFalse(app.buttons["Allow camera"].exists)
        app.buttons["Scan with camera"].tap()
        XCTAssertTrue(app.buttons["Allow camera"].waitForExistence(timeout: 5))
        app.buttons["Not now"].tap()
        XCTAssertFalse(app.buttons["Allow camera"].exists)
        app.textFields["Type a barcode"].tap()
        app.textFields["Type a barcode"].typeText("12")
        app.buttons["Look up barcode"].tap()
        XCTAssertTrue(app.staticTexts["A barcode is 8, 12, 13 or 14 digits."].waitForExistence(timeout: 5))
    }
}
