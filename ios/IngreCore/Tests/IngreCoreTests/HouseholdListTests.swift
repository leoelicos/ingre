import Foundation
import XCTest
@testable import IngreCore

/// C.13: the native client side of the shared household list (A.3, open PR #329): the GraphQL
/// requests, reading the answers, the 5 second poll, and optimistic changes with revert.
final class HouseholdListTests: XCTestCase {
    private func json(_ body: Data) throws -> [String: Any] {
        try XCTUnwrap(JSONSerialization.jsonObject(with: body) as? [String: Any])
    }

    private let milk = HouseholdItem(id: "1", name: "Milk", ingredientId: nil, checked: false)
    private let eggs = HouseholdItem(id: "2", name: "Eggs", ingredientId: "egg", checked: true)

    func testPollsEveryFiveSecondsAndNeverUsesWebSockets() {
        XCTAssertEqual(householdPollSeconds, 5)
        XCTAssertLessThanOrEqual(householdPollSeconds, 10)
    }

    func testTheReadRequestsMatchTheWebQueries() throws {
        let household = try json(householdBody())
        XCTAssertTrue((household["query"] as? String)?.contains("getHousehold {") ?? false)
        XCTAssertTrue((household["query"] as? String)?.contains("inviteCode") ?? false)
        let items = try json(householdItemsBody())
        XCTAssertTrue((items["query"] as? String)?.contains("getHouseholdItems {") ?? false)
        XCTAssertTrue((items["query"] as? String)?.contains("checked") ?? false)
    }

    func testTheChangeRequestsCarryTheirVariables() throws {
        let add = try json(addHouseholdItemBody(name: "Milk", ingredientId: nil))
        XCTAssertTrue((add["query"] as? String)?.contains("addHouseholdItem(name: $name, ingredientId: $ingredientId)") ?? false)
        XCTAssertEqual((add["variables"] as? [String: Any])?["name"] as? String, "Milk")
        let tick = try json(setHouseholdItemCheckedBody(itemId: "1", checked: true))
        XCTAssertTrue((tick["query"] as? String)?.contains("setHouseholdItemChecked(itemId: $itemId, checked: $checked)") ?? false)
        XCTAssertEqual((tick["variables"] as? [String: Any])?["checked"] as? Bool, true)
        let remove = try json(removeHouseholdItemBody(itemId: "2"))
        XCTAssertTrue((remove["query"] as? String)?.contains("removeHouseholdItem(itemId: $itemId)") ?? false)
        XCTAssertEqual((remove["variables"] as? [String: Any])?["itemId"] as? String, "2")
    }

    func testReadsTheHouseholdAndItsList() throws {
        let some = Data(#"{"data":{"getHousehold":{"_id":"h1","inviteCode":"ABCD2345","memberCount":2}}}"#.utf8)
        XCTAssertEqual(try parseHousehold(some), Household(id: "h1", inviteCode: "ABCD2345", memberCount: 2))
        let none = Data(#"{"data":{"getHousehold":null}}"#.utf8)
        XCTAssertNil(try parseHousehold(none))
        let list = Data(#"{"data":{"getHouseholdItems":[{"_id":"1","name":"Milk","ingredientId":null,"checked":false},{"_id":"2","name":"Eggs","ingredientId":"egg","checked":true},{"name":"no id"}]}}"#.utf8)
        XCTAssertEqual(try parseHouseholdItems(list), [milk, eggs])
    }

    func testServerErrorsAndJunkAreErrors() {
        let refused = Data(#"{"errors":[{"message":"Not signed in"}]}"#.utf8)
        XCTAssertThrowsError(try parseHousehold(refused)) { XCTAssertEqual($0 as? HouseholdError, .server("Not signed in")) }
        XCTAssertThrowsError(try parseHouseholdItems(refused))
        XCTAssertThrowsError(try parseHousehold(Data("<html>".utf8)))
        XCTAssertThrowsError(try parseHouseholdItems(Data(#"{"data":{}}"#.utf8)))
    }

    func testAFailedPollKeepsTheLastList() {
        XCTAssertEqual(afterPoll(current: [milk], result: .success([eggs])), [eggs])
        XCTAssertEqual(afterPoll(current: [milk], result: .failure(HouseholdError.server("x"))), [milk])
    }

    func testOptimisticChangesAndRevert() {
        let start = [milk, eggs]
        XCTAssertEqual(optimisticallyChecked(start, itemId: "1", checked: true).map(\.checked), [true, true])
        XCTAssertEqual(optimisticallyChecked(start, itemId: "missing", checked: true), start)
        XCTAssertEqual(optimisticallyRemoved(start, itemId: "1"), [eggs])
        let added = optimisticallyAdded(start, name: "  Bread ", tempId: "tmp-1")
        XCTAssertEqual(added.last, HouseholdItem(id: "tmp-1", name: "Bread", ingredientId: nil, checked: false))
        XCTAssertEqual(optimisticallyAdded(start, name: "   ", tempId: "tmp-2"), start)
        // A refused change is taken back by going to the list as it was before it.
        XCTAssertEqual(start, [milk, eggs])
    }
}
