import Foundation

/// C.16: a short tap when something is added or completed. Behind a flag, off by default.
/// The device side is a small protocol so tests can record the taps instead of feeling them.

public enum HapticEvent: Equatable, Sendable { case added, completed }

public enum ImpactStrength: Equatable, Sendable { case light, medium }

/// What the device does for one tap. The app's version uses UIImpactFeedbackGenerator.
public protocol HapticFeedback {
    func impact(_ strength: ImpactStrength)
}

/// A light tap for add, a medium one for complete.
public func impactStrength(for event: HapticEvent) -> ImpactStrength {
    switch event {
    case .added: .light
    case .completed: .medium
    }
}

/// `-IngreHaptics YES` or the INGRE_HAPTICS condition turns haptics on.
public func hapticsEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreHaptics"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}

public struct HapticPlayer {
    public let enabled: Bool
    public let feedback: HapticFeedback
    public init(enabled: Bool, feedback: HapticFeedback) {
        self.enabled = enabled
        self.feedback = feedback
    }

    /// One tap for the event, or nothing when haptics are off.
    public func play(_ event: HapticEvent) {
        guard enabled else { return }
        feedback.impact(impactStrength(for: event))
    }
}
