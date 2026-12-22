import Foundation

/// C.19: a short first-run flow in three steps, with Skip. It only describes what the app already
/// does and asks for no permission: the camera, notifications and the like are asked for in the
/// feature that needs them, at the moment it is used. Behind a flag, off by default.

public enum OnboardingStep: Int, CaseIterable, Sendable {
    case pick, list, extras

    public var title: String {
        switch self {
        case .pick: "Pick recipes"
        case .list: "Your shopping list"
        case .extras: "Add extras"
        }
    }

    public var message: String {
        switch self {
        case .pick: "Search Explore and tap a recipe to add it to your list."
        case .list: "Ingredients from your recipes are added up in one list. Change the portions and the amounts follow."
        case .extras: "Add anything else you need in Extra."
        }
    }
}

/// The flow never asks for a permission itself.
public let onboardingAsksForPermissions = false

public struct OnboardingState: Equatable, Sendable {
    public private(set) var step: OnboardingStep = .pick
    public private(set) var finished = false
    public init() {}

    public var progress: String { "Step \(step.rawValue + 1) of \(OnboardingStep.allCases.count)" }
    public var primaryLabel: String { step == OnboardingStep.allCases.last ? "Done" : "Next" }
    public var canGoBack: Bool { !finished && step != .pick }

    /// The next step, or finished after the last one.
    public mutating func next() {
        guard !finished else { return }
        if let following = OnboardingStep(rawValue: step.rawValue + 1) {
            step = following
        } else {
            finished = true
        }
    }

    public mutating func back() {
        guard canGoBack, let earlier = OnboardingStep(rawValue: step.rawValue - 1) else { return }
        step = earlier
    }

    /// Skip is there on every step.
    public mutating func skip() { finished = true }
}

private func isOn(_ name: String, _ arguments: [String]) -> Bool {
    guard let index = arguments.firstIndex(of: name), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}

/// `-IngreOnboarding YES` or the INGRE_ONBOARDING condition turns the flow on.
public func onboardingEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    compiledIn || isOn("-IngreOnboarding", arguments)
}

/// `-IngreOnboardingAlways YES` shows it even when it was seen before (for UI tests).
public func onboardingAlways(arguments: [String]) -> Bool { isOn("-IngreOnboardingAlways", arguments) }

public func shouldShowOnboarding(enabled: Bool, seen: Bool, always: Bool) -> Bool {
    enabled && (always || !seen)
}

/// Whether the flow has been finished or skipped before (a marker file exists).
public func onboardingSeen(at file: URL) -> Bool {
    FileManager.default.fileExists(atPath: file.path)
}

@discardableResult
public func markOnboardingSeen(at file: URL) -> Bool {
    do {
        try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try Data().write(to: file)
        return true
    } catch {
        return false
    }
}
