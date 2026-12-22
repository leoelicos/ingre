import UIKit
import IngreCore

/// C.16: the device's tap, through UIImpactFeedbackGenerator. Called from button actions on the main thread.
struct SystemHaptics: HapticFeedback {
    func impact(_ strength: ImpactStrength) {
        let style: UIImpactFeedbackGenerator.FeedbackStyle = switch strength {
        case .light: .light
        case .medium: .medium
        }
        MainActor.assumeIsolated {
            UIImpactFeedbackGenerator(style: style).impactOccurred()
        }
    }
}
