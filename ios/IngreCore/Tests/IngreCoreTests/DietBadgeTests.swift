import XCTest
@testable import IngreCore

/// C.18: diet badges for picked recipes, worked out from the ingredients each time and never stored.
/// The diet rules follow the web's locks (client/src/utils/profile/locks.ts and classes.ts):
/// vegetarian rules out meat, seafood, fish sauce and oyster sauce; vegan also rules out egg, dairy
/// and honey. Dairy-free and gluten-free follow the catalogue's allergen tags. Anything the rules
/// cannot place withholds every badge, so a badge is never a guess.
final class DietBadgeTests: XCTestCase {
    private func item(_ id: String, _ name: String, _ allergens: [String] = []) -> CatalogIngredient {
        CatalogIngredient(id: id, name: name, category: "", allergens: allergens)
    }

    private var catalogue: [CatalogIngredient] {
        [
            item("onion", "onion"),
            item("garlic", "garlic"),
            item("tomato", "tomato"),
            item("chickpeas", "chickpeas"),
            item("coconut-milk", "coconut milk"),
            item("honey", "honey"),
            item("beef-mince", "beef mince"),
            item("chicken-thigh", "chicken thigh"),
            item("bacon", "bacon"),
            item("cooked-prawns", "cooked prawns", ["crustacean"]),
            item("canned-tuna", "canned tuna", ["fish"]),
            item("fish-sauce", "fish sauce", ["fish"]),
            item("oyster-sauce", "oyster sauce", ["mollusc", "soy", "wheat"]),
            item("egg", "egg", ["egg"]),
            item("butter", "butter", ["milk"]),
            item("cheddar", "cheddar", ["milk"]),
            item("greek-yoghurt", "greek yoghurt", ["milk"]),
            item("spaghetti", "spaghetti", ["wheat"]),
            item("plain-flour", "plain flour", ["wheat"]),
            item("white-bread", "white bread", ["wheat", "soy"]),
            item("rolled-oats", "rolled oats", ["gluten (oats)"]),
            item("soy-sauce", "soy sauce", ["soy", "wheat"]),
            item("jasmine-rice", "jasmine rice"),
            item("peanut-butter", "peanut butter", ["peanut"]),
        ]
    }

    private func badges(_ ids: [String], names: [String: String] = [:]) -> [DietBadge] {
        recipeDietBadges(ingredientIds: ids, names: names, catalogue: catalogue)
    }

    func testVegetablesAndLegumesAreVegetarianVeganDairyFreeAndGlutenFree() {
        XCTAssertEqual(badges(["onion", "garlic", "tomato", "chickpeas", "jasmine-rice"]), [.vegetarian, .vegan, .dairyFree, .glutenFree])
    }

    func testHoneyIsVegetarianButNotVegan() {
        XCTAssertEqual(badges(["honey", "onion"]), [.vegetarian, .dairyFree, .glutenFree])
    }

    func testCoconutMilkIsNotDairy() {
        XCTAssertEqual(badges(["coconut-milk", "chickpeas"]), [.vegetarian, .vegan, .dairyFree, .glutenFree])
    }

    func testPeanutButterIsNotDairy() {
        XCTAssertEqual(badges(["peanut-butter", "white-bread"]).contains(.dairyFree), true)
        XCTAssertEqual(badges(["peanut-butter"]), [.vegetarian, .vegan, .dairyFree, .glutenFree])
    }

    func testMeatRulesOutVegetarianAndVegan() {
        for meat in ["beef-mince", "chicken-thigh", "bacon"] {
            XCTAssertEqual(badges([meat, "onion"]), [.dairyFree, .glutenFree], meat)
        }
    }

    func testSeafoodAndSeafoodSaucesRuleOutVegetarianAndVegan() {
        XCTAssertEqual(badges(["cooked-prawns", "garlic"]), [.dairyFree, .glutenFree])
        XCTAssertEqual(badges(["canned-tuna"]), [.dairyFree, .glutenFree])
        XCTAssertEqual(badges(["fish-sauce", "onion"]), [.dairyFree, .glutenFree])
        // Oyster sauce also carries wheat.
        XCTAssertEqual(badges(["oyster-sauce", "onion"]), [.dairyFree])
    }

    func testEggRulesOutVeganOnly() {
        XCTAssertEqual(badges(["egg", "tomato"]), [.vegetarian, .dairyFree, .glutenFree])
    }

    func testDairyRulesOutVeganAndDairyFree() {
        for dairy in ["butter", "cheddar", "greek-yoghurt"] {
            XCTAssertEqual(badges([dairy, "onion"]), [.vegetarian, .glutenFree], dairy)
        }
    }

    func testWheatAndGlutenRuleOutGlutenFree() {
        for gluten in ["spaghetti", "plain-flour", "white-bread", "rolled-oats", "soy-sauce"] {
            XCTAssertEqual(badges([gluten, "onion"]), [.vegetarian, .vegan, .dairyFree], gluten)
        }
    }

    func testEmptyIngredientsShowNoBadges() {
        XCTAssertEqual(badges([]), [])
        XCTAssertEqual(dietBadgeLine([]), "")
    }

    func testAnUnknownIngredientWithholdsEveryBadge() {
        XCTAssertEqual(badges(["onion", "mystery-paste"]), [])
        XCTAssertEqual(badges(["extra-1"], names: ["extra-1": "grandma's secret mix"]), [])
        // An ambiguous word is not placed either.
        XCTAssertEqual(badges(["extra-2"], names: ["extra-2": "stock"]), [])
        XCTAssertEqual(badges(["extra-3"], names: ["extra-3": "chicken stock"]), [])
    }

    func testMatchingIgnoresCase() {
        XCTAssertEqual(badges(["BEEF-MINCE", "Onion"]), [.dairyFree, .glutenFree])
        XCTAssertEqual(badges(["extra-1"], names: ["extra-1": "CHEDDAR"]), [.vegetarian, .glutenFree])
        XCTAssertEqual(badges(["extra-2"], names: ["extra-2": "Chicken Thigh"]), [.dairyFree, .glutenFree])
    }

    func testPartialWordsDoNotCount() {
        // "eggplant" is not egg, "butternut" is not butter, "graham" is not ham.
        XCTAssertEqual(badges(["extra-1"], names: ["extra-1": "eggplant"]), [.vegetarian, .vegan, .dairyFree, .glutenFree])
        XCTAssertEqual(badges(["extra-2"], names: ["extra-2": "butternut pumpkin"]), [.vegetarian, .vegan, .dairyFree, .glutenFree])
        XCTAssertEqual(badges(["extra-3"], names: ["extra-3": "graham crackers"]), [])
        // A plural still counts.
        XCTAssertEqual(badges(["extra-4"], names: ["extra-4": "Eggs"]), [.vegetarian, .dairyFree, .glutenFree])
    }

    func testFreeTextExtrasAreReadByName() {
        XCTAssertEqual(badges(["onion", "extra-1"], names: ["extra-1": "lamb shoulder"]), [.dairyFree, .glutenFree])
        XCTAssertEqual(badges(["onion", "extra-2"], names: ["extra-2": "coconut milk"]), [.vegetarian, .vegan, .dairyFree, .glutenFree])
        XCTAssertEqual(badges(["onion", "extra-3"], names: ["extra-3": "wheat noodles"]), [.vegetarian, .vegan, .dairyFree])
    }

    func testTheBadgeLineSaysEstimated() {
        XCTAssertEqual(dietBadgeLine([.vegetarian, .vegan, .dairyFree, .glutenFree]), "Estimated diets: Vegetarian, Vegan, Dairy-Free, Gluten-Free")
        XCTAssertEqual(dietBadgeLine([.dairyFree]), "Estimated diets: Dairy-Free")
        XCTAssertEqual(dietBadgeDisclaimer, "Estimated from ingredients; check labels")
    }

    func testEveryCatalogueIngredientIsPlaced() throws {
        var url = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
        var dir: URL?
        for _ in 0..<6 {
            let candidate = url.appendingPathComponent("client/src/data/ingredients.json")
            if FileManager.default.fileExists(atPath: candidate.path) { dir = candidate; break }
            url.deleteLastPathComponent()
        }
        let file = try XCTUnwrap(dir)
        let items = parseIngredients(try String(contentsOf: file, encoding: .utf8))
        XCTAssertEqual(items.count, 111)
        for item in items {
            XCTAssertFalse(recipeDietBadges(ingredientIds: [item.id], catalogue: items).isEmpty, item.id)
        }
        XCTAssertEqual(recipeDietBadges(ingredientIds: ["beef-mince"], catalogue: items), [.dairyFree, .glutenFree])
        XCTAssertEqual(recipeDietBadges(ingredientIds: ["sausages"], catalogue: items), [.dairyFree])
        XCTAssertEqual(recipeDietBadges(ingredientIds: ["honey"], catalogue: items), [.vegetarian, .dairyFree, .glutenFree])
    }
}
