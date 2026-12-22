import XCTest
@testable import IngreCore

/// C.3: the cook timer's Live Activity attributes and state.
final class CookTimerTests: XCTestCase {
    let start = Date(timeIntervalSince1970: 1_000_000)

    func testAttributesRoundTrip() throws {
        let attributes = CookTimerAttributes(recipeName: "Spaghetti bolognese")
        let data = try JSONEncoder().encode(attributes)
        XCTAssertEqual(try JSONDecoder().decode(CookTimerAttributes.self, from: data), attributes)
    }

    func testStateCountsDownAndFinishes() throws {
        let state = CookTimerState.starting(minutes: 5, now: start)
        XCTAssertEqual(state.startedAt, start)
        XCTAssertEqual(state.endsAt, start.addingTimeInterval(300))
        XCTAssertEqual(state.remaining(at: start.addingTimeInterval(60)), 240)
        XCTAssertFalse(state.isFinished(at: start.addingTimeInterval(299)))
        XCTAssertTrue(state.isFinished(at: start.addingTimeInterval(300)))
        XCTAssertEqual(state.remaining(at: start.addingTimeInterval(400)), 0)
        let data = try JSONEncoder().encode(state)
        XCTAssertEqual(try JSONDecoder().decode(CookTimerState.self, from: data), state)
    }

    func testMinutesAreClamped() {
        XCTAssertEqual(CookTimerState.clampMinutes(0), 1)
        XCTAssertEqual(CookTimerState.clampMinutes(-3), 1)
        XCTAssertEqual(CookTimerState.clampMinutes(10), 10)
        XCTAssertEqual(CookTimerState.clampMinutes(500), 180)
        XCTAssertEqual(CookTimerState.starting(minutes: 0, now: start).endsAt, start.addingTimeInterval(60))
    }

    func testFlagOffByDefault() {
        XCTAssertFalse(cookTimerEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(cookTimerEnabled(arguments: ["Ingre", "-IngreCookTimer"]))
        XCTAssertFalse(cookTimerEnabled(arguments: ["Ingre", "-IngreCookTimer", "NO"]))
        XCTAssertTrue(cookTimerEnabled(arguments: ["Ingre", "-IngreCookTimer", "YES"]))
        XCTAssertTrue(cookTimerEnabled(arguments: ["Ingre", "-IngreCookTimer", "true"]))
        XCTAssertTrue(cookTimerEnabled(arguments: [], compiledIn: true))
    }
}
