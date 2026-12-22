import XCTest

/// C.2: cook mode is off by default, and with `-IngreCookMode YES` shows one large step at a time with buttons.
final class CookModeUITests: XCTestCase {
    private func addFirstRecipe(_ app: XCUIApplication) {
        XCTAssertTrue(app.staticTexts["Explore"].waitForExistence(timeout: 5))
        let recipe = app.buttons["Spaghetti bolognese"]
        XCTAssertTrue(recipe.waitForExistence(timeout: 5))
        recipe.tap()
    }

    func testNoCookModeByDefault() {
        let app = XCUIApplication()
        app.launch()
        addFirstRecipe(app)
        XCTAssertTrue(app.staticTexts["Recipes"].exists)
        XCTAssertFalse(app.buttons["Cook Spaghetti bolognese"].exists)
    }

    func testCookModeStepsWithButtons() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreCookMode", "YES"]
        app.launch()
        addFirstRecipe(app)
        let cook = app.buttons["Cook Spaghetti bolognese"]
        XCTAssertTrue(cook.waitForExistence(timeout: 5))
        cook.tap()
        let step = app.staticTexts["cook-step"]
        XCTAssertTrue(step.waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["Step 1 of 3"].exists)
        XCTAssertFalse(app.buttons["Previous step"].isEnabled)
        app.buttons["Next step"].tap()
        XCTAssertTrue(app.staticTexts["Step 2 of 3"].waitForExistence(timeout: 5))
        app.buttons["Previous step"].tap()
        XCTAssertTrue(app.staticTexts["Step 1 of 3"].waitForExistence(timeout: 5))
        app.buttons["Close cook mode"].tap()
        XCTAssertTrue(app.staticTexts["Recipes"].waitForExistence(timeout: 5))
    }
}
