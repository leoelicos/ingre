import Foundation

/// The weekly meal plan's state (C.17): the same rules as the web planner
/// (client/src/utils/planner/planner.ts, A.13). A plan entry puts a catalogue recipe on a calendar
/// day ("YYYY-MM-DD", no time zone). Pure helpers, a reducer, and saving to one file on the device.

public struct PlanEntry: Equatable, Sendable {
    public let id: String
    public let day: String
    public let libraryId: String
    public init(id: String, day: String, libraryId: String) {
        self.id = id
        self.day = day
        self.libraryId = libraryId
    }
}

/// `-IngrePlanner YES` or the INGRE_PLANNER condition turns the planner on. Off by default.
public func plannerEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngrePlanner"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}

/// Day arithmetic is done on plain dates in UTC at noon, so no time zone or daylight saving can move a day.
private var utc: Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC")!
    return calendar
}

private func atNoon(_ day: String) -> Date? {
    let parts = day.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3 else { return nil }
    return utc.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2], hour: 12))
}

private func plain(_ date: Date) -> String {
    let c = utc.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
}

/// A date as its calendar day in `calendar` (the device's, by default), "YYYY-MM-DD".
public func isoDay(_ date: Date, calendar: Calendar = .current) -> String {
    let c = calendar.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
}

/// A day moved by whole days (negative goes back).
public func addDays(_ day: String, _ days: Int) -> String {
    guard let date = atNoon(day), let moved = utc.date(byAdding: .day, value: days, to: date) else { return day }
    return plain(moved)
}

/// The Monday of the week a day falls in.
public func mondayOf(_ day: String) -> String {
    guard let date = atNoon(day) else { return day }
    let weekday = utc.component(.weekday, from: date) // 1 is Sunday
    return addDays(day, -((weekday + 5) % 7))
}

/// The seven days of the week starting on `monday`.
public func weekDays(_ monday: String) -> [String] { (0..<7).map { addDays(monday, $0) } }

public enum MealPlanAction: Equatable, Sendable {
    case add(id: String, day: String, libraryId: String)
    case move(id: String, day: String)
    case remove(id: String)
}

/// The plan after an action. A recipe appears once per day: a clash keeps the one already there.
public func planReducer(_ state: [PlanEntry], _ action: MealPlanAction) -> [PlanEntry] {
    switch action {
    case .remove(let id):
        return state.filter { $0.id != id }
    case .add(let id, let day, let libraryId):
        if state.contains(where: { $0.day == day && $0.libraryId == libraryId }) { return state }
        return state + [PlanEntry(id: id, day: day, libraryId: libraryId)]
    case .move(let id, let day):
        guard let moving = state.first(where: { $0.id == id }), moving.day != day else { return state }
        if state.contains(where: { $0.day == day && $0.libraryId == moving.libraryId }) {
            return state.filter { $0.id != id }
        }
        return state.map { $0.id == id ? PlanEntry(id: $0.id, day: day, libraryId: $0.libraryId) : $0 }
    }
}

private func validDay(_ day: String) -> Bool {
    day.wholeMatch(of: /\d{4}-\d{2}-\d{2}/) != nil
}

/// Stored plan entries; malformed ones are dropped. nil when the text is not a list.
public func decodePlan(_ text: String) -> [PlanEntry]? {
    guard let data = text.data(using: .utf8),
          let rows = try? JSONSerialization.jsonObject(with: data) as? [Any] else { return nil }
    return rows.compactMap { row in
        guard let object = row as? [String: Any],
              let id = object["id"] as? String,
              let day = object["day"] as? String, validDay(day),
              let libraryId = object["libraryId"] as? String, !libraryId.isEmpty else { return nil }
        return PlanEntry(id: id, day: day, libraryId: libraryId)
    }
}

public func encodePlan(_ entries: [PlanEntry]) -> String {
    let rows = entries.map { ["id": $0.id, "day": $0.day, "libraryId": $0.libraryId] }
    guard let data = try? JSONSerialization.data(withJSONObject: rows, options: [.sortedKeys]) else { return "[]" }
    return String(data: data, encoding: .utf8) ?? "[]"
}

/// The saved plan, or an empty one when there is no file or it cannot be read.
public func loadPlan(from file: URL) -> [PlanEntry] {
    guard let text = try? String(contentsOf: file, encoding: .utf8) else { return [] }
    return decodePlan(text) ?? []
}

/// Saves the plan to one file, making its folder first. False when it could not be written.
@discardableResult
public func savePlan(_ entries: [PlanEntry], to file: URL) -> Bool {
    do {
        try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try encodePlan(entries).write(to: file, atomically: true, encoding: .utf8)
        return true
    } catch {
        return false
    }
}

/// A plan day ("YYYY-MM-DD") written out for people and VoiceOver, for example "Mon 21 Dec 2026".
/// The stored day is unchanged; only what is shown and read changes (the raw ISO day is read
/// digit by digit or as a subtraction by VoiceOver). A day that cannot be parsed is returned as is.
public func planDayLabel(_ day: String, locale: Locale = .current) -> String {
    guard let date = atNoon(day) else { return day }
    let formatter = DateFormatter()
    formatter.locale = locale
    formatter.calendar = utc
    formatter.timeZone = utc.timeZone
    formatter.setLocalizedDateFormatFromTemplate("EEE d MMM y")
    // Some locales put a comma after the weekday ("Mon, 21 Dec 2026"); drop it so the label reads evenly.
    return formatter.string(from: date).replacingOccurrences(of: ",", with: "")
}
