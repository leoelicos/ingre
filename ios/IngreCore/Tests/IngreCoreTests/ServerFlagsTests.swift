import XCTest
@testable import IngreCore

/// D.9: iOS reads the same server flag list as the web (the featureFlags query from B.15, #361).
final class ServerFlagsTests: XCTestCase {
    func testAsksForTheSameQueryAsTheWeb() throws {
        let body = try XCTUnwrap(JSONSerialization.jsonObject(with: serverFlagsBody()) as? [String: Any])
        XCTAssertEqual(body["query"] as? String, "query FeatureFlags { featureFlags }")
    }

    func testReadsTheFlagsTheServerLists() {
        let answer = Data(#"{"data":{"featureFlags":["tiers","cookMode"]}}"#.utf8)
        XCTAssertEqual(parseServerFlags(answer), ["tiers", "cookMode"])
    }

    func testAnEmptyListIsAnAnswerNotAFailure() {
        XCTAssertEqual(parseServerFlags(Data(#"{"data":{"featureFlags":[]}}"#.utf8)), [])
    }

    func testNoAnswerWhenTheServerFailsOrDoesNotKnowTheQuery() {
        XCTAssertNil(parseServerFlags(Data(#"{"errors":[{"message":"Cannot query field"}]}"#.utf8)))
        XCTAssertNil(parseServerFlags(Data(#"{"data":null}"#.utf8)))
        XCTAssertNil(parseServerFlags(Data(#"{"data":{"featureFlags":"tiers"}}"#.utf8)))
        XCTAssertNil(parseServerFlags(Data("not json".utf8)))
    }

    func testServerFlagsOnlyAddToTheDeviceFlags() {
        XCTAssertTrue(flagOn("tiers", deviceFlags: [], serverFlags: ["tiers"]))
        XCTAssertTrue(flagOn("tiers", deviceFlags: ["tiers"], serverFlags: []))
        XCTAssertFalse(flagOn("tiers", deviceFlags: [], serverFlags: []))
        XCTAssertFalse(flagOn("tiers", deviceFlags: ["cookMode"], serverFlags: ["cookMode"]))
    }

    func testWhenTheServerGaveNoAnswerTheDeviceFlagsAreUsedUnchanged() {
        XCTAssertTrue(flagOn("tiers", deviceFlags: ["tiers"], serverFlags: nil))
        XCTAssertFalse(flagOn("tiers", deviceFlags: [], serverFlags: nil))
    }

    func testDeviceFlagsComeFromTheLaunchArgument() {
        XCTAssertEqual(deviceFlags(arguments: ["app", "-IngreFlags", "tiers,cookMode"]), ["tiers", "cookMode"])
        XCTAssertEqual(deviceFlags(arguments: ["app", "-IngreFlags", ""]), [])
        XCTAssertEqual(deviceFlags(arguments: ["app"]), [])
        XCTAssertEqual(deviceFlags(arguments: ["app", "-IngreFlags"]), [])
    }
}
