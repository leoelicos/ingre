import Foundation

/// C.15: the app follows the system light or dark setting by default. This is the optional
/// override a person can pick: System (the default), Light or Dark.
public enum AppearanceChoice: String, CaseIterable, Sendable {
    case system, light, dark

    /// Where the app starts: following the system.
    public static let initial: AppearanceChoice = .system

    public var label: String {
        switch self {
        case .system: "System"
        case .light: "Light"
        case .dark: "Dark"
        }
    }

    /// The scheme to force, or nil to follow the system.
    public var forcedScheme: ForcedScheme? {
        switch self {
        case .system: nil
        case .light: .light
        case .dark: .dark
        }
    }
}

/// Light or dark, without importing SwiftUI into IngreCore.
public enum ForcedScheme: Equatable, Sendable { case light, dark }

/// The override picker is off by default: `-IngreAppearance YES` or the INGRE_APPEARANCE condition turns it on.
public func appearanceOverrideEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreAppearance"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}

/// C.15: where the chosen override is saved between launches (the app's own UserDefaults).
public let appearanceDefaultsKey = "ingre.appearance"

/// C.15: a launch argument that picks the appearance for this launch only, e.g.
/// `-IngreAppearanceChoice dark`. The defaults-key form `-ingre.appearance dark` works too.
public let appearanceChoiceArgument = "-IngreAppearanceChoice"

/// The saved value, or System when nothing (or something unknown) is saved.
public func appearanceChoice(stored raw: String?) -> AppearanceChoice {
    guard let raw, let choice = AppearanceChoice(rawValue: raw) else { return .initial }
    return choice
}

/// The choice named by a launch argument, or nil when there is none (or it is unknown).
public func appearanceChoiceFromLaunchArguments(_ arguments: [String]) -> AppearanceChoice? {
    for flag in [appearanceChoiceArgument, "-\(appearanceDefaultsKey)"] {
        guard let index = arguments.firstIndex(of: flag), index + 1 < arguments.count else { continue }
        if let choice = AppearanceChoice(rawValue: arguments[index + 1].lowercased()) { return choice }
    }
    return nil
}

/// C.15: reads, saves and resets the appearance override. The defaults are injectable for tests.
public struct AppearanceStore {
    private let defaults: UserDefaults

    public init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }

    /// A launch argument wins for this launch; otherwise the saved choice; otherwise System.
    public func load(arguments: [String] = []) -> AppearanceChoice {
        if let fromLaunch = appearanceChoiceFromLaunchArguments(arguments) { return fromLaunch }
        return appearanceChoice(stored: defaults.string(forKey: appearanceDefaultsKey))
    }

    public func save(_ choice: AppearanceChoice) {
        defaults.set(choice.rawValue, forKey: appearanceDefaultsKey)
    }

    /// Forgets the saved choice, so the app follows the system again.
    public func reset() {
        defaults.removeObject(forKey: appearanceDefaultsKey)
    }
}
