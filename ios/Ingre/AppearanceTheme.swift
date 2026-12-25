import Observation
import SwiftUI
import IngreCore

/// C.15: the colour assets in Assets.xcassets (light and dark values from the web palette).
/// The views use these instead of the system colours, so iOS matches the web look.
enum IngrePalette {
    static let background = Color("AppBackground")
    static let surface = Color("AppSurface")
    static let text = Color("AppText")
    static let textSecondary = Color("AppTextSecondary")
    static let primary = Color("AppPrimary")
    static let accent = Color("AppAccent")
}

extension View {
    /// C.15: the page background and text colour from the colour assets.
    func ingrePageColours() -> some View {
        foregroundStyle(IngrePalette.text)
            .background(IngrePalette.background.ignoresSafeArea())
    }
}

/// C.15: the saved appearance override, shared by the app root (which applies it to every screen)
/// and the Appearance picker on the phone page.
@MainActor @Observable
final class AppearanceModel {
    private(set) var choice: AppearanceChoice
    private let store: AppearanceStore

    init(store: AppearanceStore = AppearanceStore(), arguments: [String] = ProcessInfo.processInfo.arguments) {
        self.store = store
        self.choice = store.load(arguments: arguments)
    }

    /// Picks a choice and saves it for the next launch.
    func select(_ choice: AppearanceChoice) {
        self.choice = choice
        store.save(choice)
    }

    /// Forgets the saved choice and follows the system again.
    func reset() {
        store.reset()
        choice = .initial
    }
}

private struct AppearanceModelKey: EnvironmentKey {
    static let defaultValue: AppearanceModel? = nil
}

extension EnvironmentValues {
    var appearanceModel: AppearanceModel? {
        get { self[AppearanceModelKey.self] }
        set { self[AppearanceModelKey.self] = newValue }
    }
}
