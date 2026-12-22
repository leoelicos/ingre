import XCTest
@testable import IngreCore

/// C.18: allergen badges for recipes, worked out from the catalogue the way the web does
/// (client/src/utils/library/allergens.ts). Nothing is stored per recipe.
final class AllergenBadgeTests: XCTestCase {
    private func item(_ id: String, _ allergens: [String]) -> CatalogIngredient {
        CatalogIngredient(id: id, name: id, category: "", allergens: allergens)
    }

    private var catalogue: [CatalogIngredient] {
        [
            item("butter", ["Milk"]),
            item("almond", ["Tree nut (almond)"]),
            item("cream", ["milk"]),
            item("onion", []),
        ]
    }

    func testTheCatalogueReadsAllergens() {
        let parsed = parseIngredients(#"{"ingredients":[{"id":"butter","name":"butter","category":"dairy & eggs","allergens":["Milk"]},{"id":"onion","name":"onion","category":"fruit & veg","allergens":[]},{"id":"salt","name":"salt","category":"herbs & spices"}]}"#)
        XCTAssertEqual(parsed.map(\.allergens), [["Milk"], [], []])
    }

    func testARecipesAllergensAreUniqueLowercaseAndSorted() {
        XCTAssertEqual(recipeAllergens(ingredientIds: ["butter", "almond", "cream", "onion"], catalogue: catalogue), ["milk", "tree nut (almond)"])
        XCTAssertEqual(recipeAllergens(ingredientIds: ["onion"], catalogue: catalogue), [])
        XCTAssertEqual(recipeAllergens(ingredientIds: ["unknown"], catalogue: catalogue), [])
        XCTAssertEqual(recipeAllergens(ingredientIds: [], catalogue: catalogue), [])
    }

    func testTheBadgeTextMatchesTheWeb() {
        XCTAssertEqual(containsLine(["milk", "tree nut (almond)"]), "Contains: milk, tree nut (almond)")
        XCTAssertEqual(containsLine(["milk"]), "Contains: milk")
        XCTAssertEqual(containsLine([]), "")
    }

    func testBadgesAreOffByDefault() {
        XCTAssertFalse(badgesEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(badgesEnabled(arguments: ["Ingre", "-IngreBadges", "NO"]))
        XCTAssertTrue(badgesEnabled(arguments: ["Ingre", "-IngreBadges", "YES"]))
        XCTAssertTrue(badgesEnabled(arguments: [], compiledIn: true))
        // The earlier decision (#191, #195) stays the default: no badge unless the flag is on.
        XCTAssertFalse(showsBadges)
    }
}
