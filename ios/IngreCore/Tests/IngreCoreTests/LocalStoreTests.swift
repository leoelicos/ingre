import XCTest
@testable import IngreCore

/// C.8: the saved copy of the list and extras, and when it is used.
final class LocalStoreTests: XCTestCase {
    let dahl = StoredRecipe(
        id: "dahl",
        name: "Red lentil dahl",
        lines: [Line(ingredientId: "onion", name: "onion", quantity: 0.25, measure: "whole")],
        portions: 3
    )

    func testSnapshotRoundTrip() throws {
        var memory = ListMemory()
        memory.originals["dahl"] = dahl
        memory.copies["dahl"] = dahl
        let snapshot = LocalSnapshot(memory: memory, extras: ["foil", "napkins"])
        let data = try JSONEncoder().encode(snapshot)
        XCTAssertEqual(LocalSnapshot.decode(data), snapshot)
        XCTAssertEqual(LocalSnapshot.decode(data)?.memory.copies["dahl"]?.portions, 3)
        XCTAssertEqual(LocalSnapshot.decode(data)?.extras, ["foil", "napkins"])
    }

    func testMissingOrBadDataIsNil() {
        XCTAssertNil(LocalSnapshot.decode(nil))
        XCTAssertNil(LocalSnapshot.decode(Data("not json".utf8)))
        XCTAssertNil(LocalSnapshot.decode(Data("{\"extras\": 3}".utf8)))
    }

    func testEmptySnapshot() {
        XCTAssertEqual(LocalSnapshot.empty.memory, ListMemory())
        XCTAssertEqual(LocalSnapshot.empty.extras, [])
    }

    func testFlagOffByDefault() {
        XCTAssertFalse(localStoreEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(localStoreEnabled(arguments: ["Ingre", "-IngreLocalStore"]))
        XCTAssertFalse(localStoreEnabled(arguments: ["Ingre", "-IngreLocalStore", "NO"]))
        XCTAssertTrue(localStoreEnabled(arguments: ["Ingre", "-IngreLocalStore", "YES"]))
        XCTAssertTrue(localStoreEnabled(arguments: [], compiledIn: true))
    }
}
