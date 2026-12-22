import XCTest
@testable import IngreCore

/// C.9: the domain function behind "Add milk to shopping list".
final class ShoppingListIntentTests: XCTestCase {
    func testAddsItem() {
        XCTAssertEqual(addShoppingListItem([], "milk"), ["milk"])
        XCTAssertEqual(addShoppingListItem(["eggs"], "  milk "), ["eggs", "milk"])
    }

    func testIgnoresBlankAndDuplicates() {
        XCTAssertEqual(addShoppingListItem(["eggs"], "   "), ["eggs"])
        XCTAssertEqual(addShoppingListItem(["Milk"], "milk"), ["Milk"])
    }

    func testPendingItemsRoundTripAndMerge() throws {
        let data = try JSONEncoder().encode(["milk", "bread"])
        XCTAssertEqual(decodePendingShoppingItems(data), ["milk", "bread"])
        XCTAssertEqual(decodePendingShoppingItems(nil), [])
        XCTAssertEqual(decodePendingShoppingItems(Data("bad".utf8)), [])
        XCTAssertEqual(mergePendingShoppingItems(existing: ["eggs"], pending: ["milk", "Eggs", ""]), ["eggs", "milk"])
    }

    func testFlagOffByDefault() {
        XCTAssertFalse(siriShortcutsEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(siriShortcutsEnabled(arguments: ["Ingre", "-IngreSiri"]))
        XCTAssertFalse(siriShortcutsEnabled(arguments: ["Ingre", "-IngreSiri", "NO"]))
        XCTAssertTrue(siriShortcutsEnabled(arguments: ["Ingre", "-IngreSiri", "YES"]))
        XCTAssertTrue(siriShortcutsEnabled(arguments: [], compiledIn: true))
    }
}
