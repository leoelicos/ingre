// C.2: dedicated hands-free cook mode. Step state only; the view is in the app.
import Foundation

/// One recipe's method, shown one step at a time.
public struct CookMode: Equatable, Sendable {
    public let steps: [String]
    public private(set) var index: Int

    /// Minimum horizontal drag, in points, that counts as a swipe.
    public static let swipeDistance: Double = 50

    public init(steps: [String]) {
        self.steps = steps
        self.index = 0
    }

    public var isEmpty: Bool { steps.isEmpty }
    public var currentStep: String? { steps.indices.contains(index) ? steps[index] : nil }
    public var progress: String { steps.isEmpty ? "" : "Step \(index + 1) of \(steps.count)" }
    public var canGoBack: Bool { index > 0 }
    public var canGoForward: Bool { index + 1 < steps.count }

    public mutating func next() {
        if canGoForward { index += 1 }
    }

    public mutating func back() {
        if canGoBack { index -= 1 }
    }

    /// Swipe left goes to the next step, swipe right goes back. Short or mostly vertical drags do nothing.
    public mutating func swipe(horizontal: Double, vertical: Double) {
        guard abs(horizontal) >= Self.swipeDistance, abs(horizontal) > abs(vertical) else { return }
        if horizontal < 0 { next() } else { back() }
    }
}

/// C.2: cook mode is off by default; `-IngreCookMode YES` (UI tests) or the INGRE_COOK_MODE condition turns it on.
public func cookModeEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreCookMode"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}
