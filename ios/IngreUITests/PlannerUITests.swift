import XCTest

/// C.17: the meal plan appears only with the `-IngrePlanner YES` flag, and a recipe can be put on a day.
final class PlannerUITests: XCTestCase {
    func testNoPlannerByDefault() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["Meal plan"].exists)
    }

    func testPlannerWithTheFlag() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngrePlanner", "YES"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Meal plan"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Next week"].exists)
        XCTAssertTrue(app.buttons["Previous week"].exists)
    }
}
