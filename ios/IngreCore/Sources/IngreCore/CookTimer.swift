// C.3: Live Activity cook timer. Plain Codable types so they can be tested on Linux;
// the ActivityKit wrappers live in the app and the widget extension.
import Foundation

/// Fixed information about a cook timer.
public struct CookTimerAttributes: Codable, Hashable, Sendable {
    public let recipeName: String
    public init(recipeName: String) {
        self.recipeName = recipeName
    }
}

/// The changing part of a cook timer: when it started and when it ends.
public struct CookTimerState: Codable, Hashable, Sendable {
    public static let minMinutes = 1
    public static let maxMinutes = 180

    public let startedAt: Date
    public let endsAt: Date

    public init(startedAt: Date, endsAt: Date) {
        self.startedAt = startedAt
        self.endsAt = endsAt
    }

    public static func clampMinutes(_ minutes: Int) -> Int {
        min(max(minutes, minMinutes), maxMinutes)
    }

    public static func starting(minutes: Int, now: Date) -> CookTimerState {
        CookTimerState(startedAt: now, endsAt: now.addingTimeInterval(Double(clampMinutes(minutes)) * 60))
    }

    /// Whole seconds left, never below zero.
    public func remaining(at now: Date) -> Int {
        max(0, Int(endsAt.timeIntervalSince(now).rounded(.down)))
    }

    public func isFinished(at now: Date) -> Bool {
        now >= endsAt
    }
}

/// C.3: the cook timer is off by default; `-IngreCookTimer YES` (UI tests) or the INGRE_COOK_TIMER condition turns it on.
public func cookTimerEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreCookTimer"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}

#if canImport(ActivityKit)
import ActivityKit

/// C.3: the Live Activity attributes, in the shared package so the app and the widget extension use the same type.
@available(iOS 16.1, *)
public struct CookTimerActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable, Sendable {
        public var startedAt: Date
        public var endsAt: Date

        public init(_ state: CookTimerState) {
            startedAt = state.startedAt
            endsAt = state.endsAt
        }

        public var range: ClosedRange<Date> { min(startedAt, endsAt)...max(startedAt, endsAt) }
    }

    public var recipeName: String

    public init(recipeName: String) {
        self.recipeName = recipeName
    }
}
#endif
