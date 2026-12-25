import SwiftUI
import UIKit
import IngreCore

/// C.2: full-screen cook mode, one large step at a time. Buttons or a swipe move between steps.
/// The screen stays on while it is open.
struct CookModeView: View {
    let recipeName: String
    @State private var cook: CookMode
    @Environment(\.dismiss) private var dismiss

    private var stepText: some View {
        VStack(alignment: .leading, spacing: 24) {
            Text(cook.progress)
                .font(.title3)
                .foregroundStyle(IngrePalette.textSecondary)
                .accessibilityIdentifier("cook-progress")
            Text(cook.currentStep ?? "This recipe has no method yet.")
                .font(.largeTitle)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("cook-step")
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    init(recipeName: String, steps: [String]) {
        self.recipeName = recipeName
        _cook = State(initialValue: CookMode(steps: steps))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            AdaptiveRow {
                Text(recipeName).font(.title2).accessibilityAddTraits(.isHeader)
                Spacer()
                Button("Close cook mode") { dismiss() }
                    .frame(minHeight: 44)
            }
            // C.14: at large accessibility text sizes a long step can be taller than the screen.
            // Keep the centred layout when it fits, and let the step scroll when it does not.
            ViewThatFits(in: .vertical) {
                VStack(alignment: .leading, spacing: 24) {
                    Spacer()
                    stepText
                    Spacer()
                }
                ScrollView {
                    stepText
                }
            }
            AdaptiveRow {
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
        .ingrePageColours()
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
