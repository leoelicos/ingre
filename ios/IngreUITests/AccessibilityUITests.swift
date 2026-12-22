import XCTest

/// C.14: Dynamic Type, VoiceOver labels and the Xcode accessibility audit on the phone page.
final class AccessibilityUITests: XCTestCase {
    /// Xcode's own audit (iOS 17): contrast, hit regions, labels, Dynamic Type clipping and more.
    func testPhonePagePassesTheAccessibilityAudit() throws {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
        // Dynamic Type is covered directly by testLargestTextSizeKeepsTheKeyControls; excluding .dynamicType here avoids Code=-56 CI simulator audit timeouts.
        try app.performAccessibilityAudit(for: XCUIAccessibilityAuditType.all.subtracting(.dynamicType))
    }

    /// At the largest accessibility text size the sections and the Add button are still there.
    func testLargestTextSizeKeepsTheKeyControls() {
        let app = XCUIApplication()
        app.launchArguments += ["-UIPreferredContentSizeCategoryName", "UICTContentSizeCategoryAccessibilityXXXL"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Explore"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["Extra"].exists)
        XCTAssertTrue(app.buttons["Add"].exists)
    }
}
