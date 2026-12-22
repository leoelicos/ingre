import XCTest

/// C.18: allergen badges appear on picked recipes only with the `-IngreBadges YES` flag.
final class AllergenBadgeUITests: XCTestCase {
    private func pickFirstRecipe(_ app: XCUIApplication) {
        XCTAssertTrue(app.staticTexts["Extra"].waitForExistence(timeout: 5))
        let recipe = app.buttons.matching(NSPredicate(format: "label == 'Spaghetti bolognese'")).firstMatch
        if recipe.waitForExistence(timeout: 5) { recipe.tap() }
    }

    func testNoBadgeByDefault() {
        let app = XCUIApplication()
        app.launch()
        pickFirstRecipe(app)
        XCTAssertFalse(app.staticTexts["allergen-badge"].exists)
        XCTAssertFalse(app.otherElements["badge"].exists)
        XCTAssertFalse(app.otherElements["nutrition-badge"].exists)
    }

    func testBadgeWithTheFlag() {
        let app = XCUIApplication()
        app.launchArguments += ["-IngreBadges", "YES"]
        app.launch()
        pickFirstRecipe(app)
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Contains: '")).firstMatch.waitForExistence(timeout: 5))
        // C.18: the approximate nutrition badge, with the USDA disclaimer
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Per serving: '")).firstMatch.waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["Approximate values from USDA FoodData Central"].exists)
    }
}
