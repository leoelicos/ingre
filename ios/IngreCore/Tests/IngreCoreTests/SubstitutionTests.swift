import XCTest
@testable import IngreCore

/// C.12: the same lookup as the web substitution map (client/src/utils/substitutions/substitutions.ts, A.5).
final class SubstitutionTests: XCTestCase {
    private let json = #"{"_note":"x","substitutions":{"butter":["vegetable-oil","olive-oil"],"cream":["coconut-milk","natural-yoghurt","ghost"],"bad":"nope","mixed":["olive-oil",3]}}"#

    private func ingredient(_ id: String) -> CatalogIngredient {
        CatalogIngredient(id: id, name: id, category: "")
    }

    private var catalogue: [CatalogIngredient] {
        ["butter", "vegetable-oil", "olive-oil", "cream", "coconut-milk", "natural-yoghurt"].map(ingredient)
    }

    func testParsesTheMapShape() {
        let map = parseSubstitutions(json)
        XCTAssertEqual(map["butter"], ["vegetable-oil", "olive-oil"])
        XCTAssertNil(map["bad"])
        XCTAssertEqual(map["mixed"], ["olive-oil"])
        XCTAssertEqual(parseSubstitutions(""), [:])
        XCTAssertEqual(parseSubstitutions("{}"), [:])
    }

    func testAKnownIngredientReturnsItsSubstitutesInOrder() {
        let found = substitutesFor("butter", catalogue: catalogue, map: parseSubstitutions(json))
        XCTAssertEqual(found.substitutes.map(\.id), ["vegetable-oil", "olive-oil"])
        XCTAssertNil(found.message)
    }

    func testAnUnknownIngredientReturnsNothingAndAMessage() {
        let found = substitutesFor("not-an-ingredient", catalogue: catalogue, map: parseSubstitutions(json))
        XCTAssertEqual(found.substitutes, [])
        XCTAssertEqual(found.message, "No substitutes known for this ingredient.")
        XCTAssertFalse(hasSubstitutes("not-an-ingredient", map: parseSubstitutions(json)))
        XCTAssertTrue(hasSubstitutes("butter", map: parseSubstitutions(json)))
    }

    func testASubstituteTheCatalogueLacksIsLeftOut() {
        let found = substitutesFor("cream", catalogue: catalogue, map: parseSubstitutions(json))
        XCTAssertEqual(found.substitutes.map(\.id), ["coconut-milk", "natural-yoghurt"])
    }

    /// The web map is the source of truth. When it is present in the checkout, every entry must be
    /// 2 to 3 distinct ids, never the ingredient itself, as the web tests require.
    func testTheWebMapFileParsesAndKeepsItsRules() throws {
        let file = URL(fileURLWithPath: #filePath)
            .deletingLastPathComponent().deletingLastPathComponent()
            .deletingLastPathComponent().deletingLastPathComponent()
            .deletingLastPathComponent().deletingLastPathComponent()
            .appendingPathComponent("client/src/data/substitutions.json")
        guard let text = try? String(contentsOf: file, encoding: .utf8) else {
            throw XCTSkip("client/src/data/substitutions.json is not in this checkout yet (A.5, PR #334)")
        }
        let map = parseSubstitutions(text)
        XCTAssertGreaterThanOrEqual(map.count, 20)
        for (id, subs) in map {
            XCTAssertTrue((2...3).contains(subs.count), id)
            XCTAssertEqual(Set(subs).count, subs.count, id)
            XCTAssertFalse(subs.contains(id), id)
        }
    }
}
