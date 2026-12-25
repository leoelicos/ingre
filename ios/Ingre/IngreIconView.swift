import SwiftUI
import IngreCore

/// D.5: draws a semantic icon as an SF Symbol, only when launched with `-IngreIcons YES`.
/// Off by default it draws nothing, so existing screens look the same. Decorative:
/// the surrounding control carries the label.
struct IngreIconView: View {
    let icon: IngreIcon
    var arguments: [String] = ProcessInfo.processInfo.arguments

    var body: some View {
        // D.9: the server flags kept from the last launch can turn icons on too, unless -IngreIcons is given.
        if featureEnabled(
            "-IngreIcons",
            localEnabled: iconsEnabled(arguments: arguments),
            arguments: arguments,
            serverFlags: LaunchServerFlags.kept
        ) {
            Image(systemName: icon.sfSymbol)
                .accessibilityHidden(true)
        }
    }
}
