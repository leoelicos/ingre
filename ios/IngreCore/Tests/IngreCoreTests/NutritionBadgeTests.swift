import XCTest
@testable import IngreCore

/// C.18: approximate nutrition badges for picked recipes, from the USDA FoodData Central table
/// shared with A.14 (#341). Mirrors client/src/utils/nutrition/nutrition.ts. Behind `-IngreBadges YES`.
final class NutritionBadgeTests: XCTestCase {
    /// Made-up round numbers, for arithmetic only: they are test fixtures, not food data.
    private let fixtureTable: NutritionTable = [
        "flour": Nutrients(energyKcal: 300, proteinG: 10, fatG: 1, carbsG: 60),
        "oil": Nutrients(energyKcal: 800, proteinG: 0, fatG: 90, carbsG: 0),
    ]

    private let fixtureItems: [CatalogIngredient] = [
        CatalogIngredient(id: "flour", name: "flour", category: ""),
        CatalogIngredient(id: "oil", name: "oil", category: ""),
        CatalogIngredient(id: "egg", name: "egg", category: "", approxGrams: 50),
        CatalogIngredient(id: "garlic", name: "garlic", category: "", measureGrams: ["clove": 5]),
        CatalogIngredient(id: "mystery", name: "mystery", category: ""),
    ]

    private func catalogueDir() -> URL? {
        var url = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
        for _ in 0..<6 {
            let candidate = url.appendingPathComponent("client/src/data/recipes.json")
            if FileManager.default.fileExists(atPath: candidate.path) {
                return candidate.deletingLastPathComponent()
            }
            url.deleteLastPathComponent()
        }
        return nil
    }

    // MARK: the bundled USDA table

    func testTheBundledTableLoadsAll83VerifiedIngredients() throws {
        let usda = try XCTUnwrap(bundledUsdaNutrition())
        XCTAssertEqual(usda.source, "USDA FoodData Central")
        XCTAssertEqual(usda.table.count, 83)
        XCTAssertEqual(usda.unmatched.sorted(), ["bean-sprouts", "garam-masala", "haloumi", "rice-paper", "salad-mix", "sausages"])
        XCTAssertTrue(usda.unmatched.allSatisfy { usda.table[$0] == nil })
        XCTAssertTrue(usda.table.values.allSatisfy { $0.fdcId > 0 && !$0.description.isEmpty })
        // Values as published by USDA, copied unchanged from A.14's file.
        XCTAssertEqual(usda.table["spaghetti"]?.per100g, Nutrients(energyKcal: 371, proteinG: 13, fatG: 1.51, carbsG: 74.7))
        XCTAssertEqual(usda.table["beef-mince"]?.fdcId, 174036)
    }

    func testEveryIngredientOfThe30RecipesIsEitherInTheTableOrListedAsUnmatched() throws {
        let root = try XCTUnwrap(catalogueDir())
        let recipes = parseRecipes(try String(contentsOf: root.appendingPathComponent("recipes.json"), encoding: .utf8))
        XCTAssertEqual(recipes.count, 30)
        let usda = try XCTUnwrap(bundledUsdaNutrition())
        let used = Set(recipes.flatMap { $0.lines.map(\.ingredientId) })
        XCTAssertEqual(used.count, 89)
        XCTAssertEqual(used.subtracting(usda.table.keys).sorted(), usda.unmatched.sorted())
    }

    // MARK: grams and sums (A.14's rules)

    func testALineBecomesGramsByTheShoppingListsRules() {
        XCTAssertEqual(nutritionGrams(ingredientId: "flour", quantity: 200, measure: "g", catalogue: fixtureItems), 200)
        XCTAssertEqual(nutritionGrams(ingredientId: "oil", quantity: 2, measure: "tbsp", catalogue: fixtureItems), 40)
        XCTAssertEqual(nutritionGrams(ingredientId: "egg", quantity: 2, measure: "whole", catalogue: fixtureItems), 100)
        XCTAssertEqual(nutritionGrams(ingredientId: "garlic", quantity: 3, measure: "clove", catalogue: fixtureItems), 15)
        XCTAssertNil(nutritionGrams(ingredientId: "mystery", quantity: 1, measure: "pinch", catalogue: fixtureItems))
        XCTAssertNil(nutritionGrams(ingredientId: "mystery", quantity: 1, measure: "whole", catalogue: fixtureItems))
        XCTAssertEqual(nutritionGrams(ingredientId: "unlisted", quantity: 1, measure: "g", catalogue: fixtureItems), 1)
        XCTAssertNil(nutritionGrams(ingredientId: "unlisted", quantity: 1, measure: "whole", catalogue: fixtureItems))
    }

    func testTheSameRecipeAlwaysSumsToTheSameTotalsAndPerServing() {
        let lines = [CatalogLine(ingredientId: "flour", quantity: 200, measure: "g"), CatalogLine(ingredientId: "oil", quantity: 20, measure: "ml")]
        let first = sumNutrition(lines: lines, portions: 2, catalogue: fixtureItems, table: fixtureTable)
        XCTAssertEqual(first, sumNutrition(lines: lines, portions: 2, catalogue: fixtureItems, table: fixtureTable))
        XCTAssertEqual(first.total, Nutrients(energyKcal: 760, proteinG: 20, fatG: 20, carbsG: 120))
        XCTAssertEqual(first.perServing, Nutrients(energyKcal: 380, proteinG: 10, fatG: 10, carbsG: 60))
        XCTAssertEqual(first.counted, 2)
        XCTAssertEqual(first.lines, 2)
        XCTAssertEqual(first.uncounted, [])
    }

    func testLinesWithNoTableRowOrNoWeightAreLeftOutAndNamedNeverGuessed() {
        let lines = [
            CatalogLine(ingredientId: "flour", quantity: 100, measure: "g"),
            CatalogLine(ingredientId: "egg", quantity: 1, measure: "whole"),
            CatalogLine(ingredientId: "mystery", quantity: 1, measure: "pinch"),
        ]
        let sum = sumNutrition(lines: lines, portions: 1, catalogue: fixtureItems, table: fixtureTable)
        XCTAssertEqual(sum.total.energyKcal, 300)
        XCTAssertEqual(sum.counted, 1)
        XCTAssertEqual(sum.lines, 3)
        XCTAssertEqual(sum.uncounted, ["egg", "mystery"])
        let empty = sumNutrition(lines: lines, portions: 1, catalogue: fixtureItems, table: [:])
        XCTAssertEqual(empty.total, Nutrients(energyKcal: 0, proteinG: 0, fatG: 0, carbsG: 0))
        XCTAssertEqual(empty.counted, 0)
    }

    // MARK: the bundled recipes, per serving as A.14 computes them

    func testBundledRecipesGetDeterministicPerServingFigures() throws {
        let root = try XCTUnwrap(catalogueDir())
        let items = parseIngredients(try String(contentsOf: root.appendingPathComponent("ingredients.json"), encoding: .utf8))
        let recipes = parseRecipes(try String(contentsOf: root.appendingPathComponent("recipes.json"), encoding: .utf8))
        let usda = try XCTUnwrap(bundledUsdaNutrition())
        func sum(_ id: String) throws -> NutritionSum {
            let recipe = try XCTUnwrap(recipes.first { $0.id == id })
            return sumNutrition(lines: recipe.lines, portions: recipe.portions, catalogue: items, table: usda.per100g)
        }
        let bolognese = try sum("spaghetti-bolognese")
        XCTAssertEqual(bolognese, try sum("spaghetti-bolognese"))
        XCTAssertEqual(bolognese.perServing, Nutrients(energyKcal: 931.3, proteinG: 43.6, fatG: 40.4, carbsG: 99.2))
        XCTAssertEqual(bolognese.uncounted, [])
        let dahl = try sum("dahl")
        XCTAssertEqual(dahl.perServing, Nutrients(energyKcal: 642.3, proteinG: 25.9, fatG: 8, carbsG: 118.2))
        XCTAssertEqual(dahl.uncounted, ["garam-masala"])
        let wraps = try sum("spiced-chicken-wraps")
        XCTAssertEqual(wraps.uncounted, ["wraps", "salad-mix"])
        // A picked copy scaled to 2 portions has twice the lines and twice the portions: same per serving.
        let recipe = try XCTUnwrap(recipes.first { $0.id == "spaghetti-bolognese" })
        let doubled = recipe.lines.map { CatalogLine(ingredientId: $0.ingredientId, quantity: $0.quantity * 2, measure: $0.measure) }
        XCTAssertEqual(sumNutrition(lines: doubled, portions: 2, catalogue: items, table: usda.per100g).perServing, bolognese.perServing)
    }

    // MARK: wording

    func testTheBadgeTextMatchesTheWebAndCarriesTheDisclaimer() {
        let sum = NutritionSum(
            total: Nutrients(energyKcal: 760, proteinG: 20, fatG: 20, carbsG: 120),
            perServing: Nutrients(energyKcal: 380, proteinG: 10, fatG: 10.5, carbsG: 60),
            counted: 1, lines: 2, uncounted: ["egg"]
        )
        XCTAssertEqual(nutritionDisclaimer, "Approximate values from USDA FoodData Central")
        XCTAssertEqual(sum.disclaimer, nutritionDisclaimer)
        XCTAssertEqual(
            nutritionBadgeLines(sum, names: ["egg": "egg"]),
            [
                "Per serving: 380 kcal, protein 10 g, fat 10.5 g, carbs 60 g",
                "Based on 1 of 2 ingredients; not counted: egg",
                "Approximate values from USDA FoodData Central",
            ]
        )
        let full = NutritionSum(total: sum.total, perServing: sum.perServing, counted: 2, lines: 2, uncounted: [])
        XCTAssertEqual(nutritionBadgeLines(full, names: [:]).count, 2)
    }
}
