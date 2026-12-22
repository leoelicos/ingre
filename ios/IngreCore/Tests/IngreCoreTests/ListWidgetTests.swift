import XCTest
@testable import IngreCore

/// C.4: the snapshot the app shares with the list widget, and the widget's timeline entries.
final class ListWidgetTests: XCTestCase {
    let now = Date(timeIntervalSince1970: 2_000_000)

    func testSnapshotFromList() {
        let snapshot = ListWidgetSnapshot.make(recipeNames: ["Spaghetti bolognese", "Egg fried rice"], ingredientCount: 7)
        XCTAssertEqual(snapshot.recipeCount, 2)
        XCTAssertEqual(snapshot.ingredientCount, 7)
        XCTAssertEqual(snapshot.nextRecipe, "Egg fried rice")
        let empty = ListWidgetSnapshot.make(recipeNames: [], ingredientCount: 0)
        XCTAssertEqual(empty, .empty)
        XCTAssertNil(empty.nextRecipe)
    }

    func testSnapshotRoundTripAndBadData() throws {
        let snapshot = ListWidgetSnapshot.make(recipeNames: ["Dahl"], ingredientCount: 3)
        let data = try JSONEncoder().encode(snapshot)
        XCTAssertEqual(ListWidgetSnapshot.decode(data), snapshot)
        XCTAssertEqual(ListWidgetSnapshot.decode(nil), .empty)
        XCTAssertEqual(ListWidgetSnapshot.decode(Data("not json".utf8)), .empty)
    }

    func testTimelineHasOneEntryNow() {
        let snapshot = ListWidgetSnapshot.make(recipeNames: ["Dahl"], ingredientCount: 3)
        let entries = listWidgetTimeline(snapshot: snapshot, now: now)
        XCTAssertEqual(entries.count, 1)
        XCTAssertEqual(entries.first?.date, now)
        XCTAssertEqual(entries.first?.snapshot, snapshot)
    }

    func testLabels() {
        XCTAssertEqual(ListWidgetSnapshot.empty.recipeLabel, "No recipes yet")
        XCTAssertEqual(ListWidgetSnapshot.make(recipeNames: ["Dahl"], ingredientCount: 1).recipeLabel, "1 recipe")
        XCTAssertEqual(ListWidgetSnapshot.make(recipeNames: ["A", "B"], ingredientCount: 1).recipeLabel, "2 recipes")
        XCTAssertEqual(ListWidgetSnapshot.make(recipeNames: ["A"], ingredientCount: 1).ingredientLabel, "1 ingredient")
        XCTAssertEqual(ListWidgetSnapshot.empty.ingredientLabel, "0 ingredients")
    }

    func testAppGroupName() {
        XCTAssertEqual(listWidgetAppGroup, "group.com.leoelicos.ingre")
        XCTAssertEqual(listWidgetSnapshotKey, "listWidgetSnapshot")
    }
}
