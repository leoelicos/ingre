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
