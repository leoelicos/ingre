import SwiftUI
import IngreCore

/// D.5: draws a semantic icon as an SF Symbol, only when launched with `-IngreIcons YES`.
/// Off by default it draws nothing, so existing screens look the same. Decorative:
/// the surrounding control carries the label.
struct IngreIconView: View {
    let icon: IngreIcon
    var arguments: [String] = ProcessInfo.processInfo.arguments

    var body: some View {
        if iconsEnabled(arguments: arguments) {
            Image(systemName: icon.sfSymbol)
                .accessibilityHidden(true)
        }
    }
}
