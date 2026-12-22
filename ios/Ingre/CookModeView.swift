import SwiftUI
import UIKit
import IngreCore

/// C.2: full-screen cook mode, one large step at a time. Buttons or a swipe move between steps.
/// The screen stays on while it is open.
struct CookModeView: View {
    let recipeName: String
    @State private var cook: CookMode
    @Environment(\.dismiss) private var dismiss

    init(recipeName: String, steps: [String]) {
        self.recipeName = recipeName
        _cook = State(initialValue: CookMode(steps: steps))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            HStack {
                Text(recipeName).font(.title2).accessibilityAddTraits(.isHeader)
                Spacer()
                Button("Close cook mode") { dismiss() }
                    .frame(minHeight: 44)
            }
            Spacer()
            Text(cook.progress)
                .font(.title3)
                .accessibilityIdentifier("cook-progress")
            Text(cook.currentStep ?? "This recipe has no method yet.")
                .font(.largeTitle)
                .accessibilityIdentifier("cook-step")
            Spacer()
            HStack {
                Button("Previous step") { cook.back() }
                    .disabled(!cook.canGoBack)
                    .frame(minWidth: 44, minHeight: 60)
                Spacer()
                Button("Next step") { cook.next() }
                    .disabled(!cook.canGoForward)
                    .frame(minWidth: 44, minHeight: 60)
            }
            .font(.title2)
        }
        .padding(24)
        .contentShape(Rectangle())
        .gesture(
            DragGesture(minimumDistance: 20).onEnded { value in
                cook.swipe(
                    horizontal: Double(value.translation.width),
                    vertical: Double(value.translation.height)
                )
            }
        )
        .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
    }
}
