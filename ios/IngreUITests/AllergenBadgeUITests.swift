import XCTest

/// C.18: allergen, nutrition and diet badges appear on picked recipes only with the `-IngreBadges YES` flag.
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
        XCTAssertFalse(app.otherElements["diet-badge"].exists)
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
        // C.18: spaghetti bolognese has beef, parmesan and wheat, so it earns no diet badge
        XCTAssertFalse(app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'Estimated diets: '")).firstMatch.exists)
    }
}
