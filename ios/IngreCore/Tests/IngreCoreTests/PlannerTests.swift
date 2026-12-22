import Foundation
import XCTest
@testable import IngreCore

/// C.17: the weekly meal plan's state, the same rules as the web planner (client/src/utils/planner, A.13).
final class PlannerTests: XCTestCase {
    private func entry(_ id: String, _ day: String, _ recipe: String = "dahl") -> PlanEntry {
        PlanEntry(id: id, day: day, libraryId: recipe)
    }

    func testDaysAddAcrossMonthEnds() {
        XCTAssertEqual(addDays("2026-12-30", 3), "2027-01-02")
        XCTAssertEqual(addDays("2026-03-01", -1), "2026-02-28")
        XCTAssertEqual(addDays("2028-02-28", 1), "2028-02-29")
    }

    func testIsoDayUsesTheCalendarDay() {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Australia/Sydney")!
        let late = calendar.date(from: DateComponents(year: 2026, month: 12, day: 4, hour: 23, minute: 59))!
        XCTAssertEqual(isoDay(late, calendar: calendar), "2026-12-04")
    }

    func testAWeekStartsOnMondayAndHasSevenDays() {
        XCTAssertEqual(mondayOf("2026-12-14"), "2026-12-14")
        XCTAssertEqual(mondayOf("2026-12-16"), "2026-12-14")
        XCTAssertEqual(mondayOf("2026-12-20"), "2026-12-14")
        XCTAssertEqual(weekDays("2026-12-28"), [
            "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03",
        ])
    }

    func testAddPutsARecipeOnADayOnce() {
        let one = planReducer([], .add(id: "a", day: "2026-12-14", libraryId: "dahl"))
        XCTAssertEqual(one, [entry("a", "2026-12-14")])
        XCTAssertEqual(planReducer(one, .add(id: "b", day: "2026-12-14", libraryId: "dahl")), one)
        XCTAssertEqual(planReducer(one, .add(id: "c", day: "2026-12-15", libraryId: "dahl")).count, 2)
    }

    func testMoveChangesTheDayMergesAClashAndIgnoresUnknown() {
        let state = [entry("a", "2026-12-14"), entry("b", "2026-12-15")]
        XCTAssertEqual(planReducer(state, .move(id: "a", day: "2026-12-16")), [entry("a", "2026-12-16"), entry("b", "2026-12-15")])
        XCTAssertEqual(planReducer(state, .move(id: "a", day: "2026-12-15")), [entry("b", "2026-12-15")])
        XCTAssertEqual(planReducer(state, .move(id: "a", day: "2026-12-14")), state)
        XCTAssertEqual(planReducer(state, .move(id: "zzz", day: "2026-12-16")), state)
    }

    func testRemoveDropsOneEntry() {
        let state = [entry("a", "2026-12-14"), entry("b", "2026-12-15")]
        XCTAssertEqual(planReducer(state, .remove(id: "a")), [entry("b", "2026-12-15")])
        XCTAssertEqual(planReducer(state, .remove(id: "zzz")), state)
    }

    func testStoredPlansKeepGoodEntriesAndDropBadOnes() {
        XCTAssertNil(decodePlan("nope"))
        XCTAssertNil(decodePlan(#"{"a":1}"#))
        let text = #"[{"id":"a","day":"2026-12-14","libraryId":"dahl"},{"id":"b","day":"14/12","libraryId":"dahl"},{"id":"c","day":"2026-12-15","libraryId":""},{"day":"2026-12-15"},3]"#
        XCTAssertEqual(decodePlan(text), [entry("a", "2026-12-14")])
    }

    func testAPlanSurvivesBeingSavedAndLoaded() throws {
        let directory = FileManager.default.temporaryDirectory.appendingPathComponent("ingre-plan-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: directory) }
        let file = directory.appendingPathComponent("plan.json")
        XCTAssertEqual(loadPlan(from: file), [])
        let plan = [entry("a", "2026-12-14"), entry("b", "2026-12-16", "shaking-beef")]
        XCTAssertTrue(savePlan(plan, to: file))
        XCTAssertEqual(loadPlan(from: file), plan)
    }

    func testThePlannerIsOffByDefault() {
        XCTAssertFalse(plannerEnabled(arguments: ["Ingre"]))
        XCTAssertFalse(plannerEnabled(arguments: ["Ingre", "-IngrePlanner", "NO"]))
        XCTAssertTrue(plannerEnabled(arguments: ["Ingre", "-IngrePlanner", "YES"]))
        XCTAssertTrue(plannerEnabled(arguments: [], compiledIn: true))
    }
}

final class PlannerDayLabelTests: XCTestCase {
    func testAPlanDayIsWrittenOutForPeopleAndVoiceOver() {
        let au = Locale(identifier: "en_AU")
        XCTAssertEqual(planDayLabel("2026-12-21", locale: au), "Mon 21 Dec 2026")
        XCTAssertEqual(planDayLabel("2026-01-01", locale: au), "Thu 1 Jan 2026")
    }

    func testADayThatCannotBeParsedIsShownUnchanged() {
        XCTAssertEqual(planDayLabel("not a day"), "not a day")
        XCTAssertEqual(planDayLabel(""), "")
    }
}
