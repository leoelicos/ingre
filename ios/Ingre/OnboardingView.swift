import SwiftUI
import IngreCore

/// C.19: the three-step first-run flow. It replaces the page until it is finished or skipped (no
/// sheet or overlay). Skip is on every step. It asks for no permission.
struct OnboardingView: View {
    let onFinish: () -> Void
    @State private var state = OnboardingState()

    var body: some View {
        // C.14: at large accessibility text sizes the step text can be taller than the screen,
        // so it scrolls while Skip, Back and Next stay reachable at the bottom.
        VStack(alignment: .leading, spacing: 16) {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text(state.progress).font(.footnote).foregroundStyle(IngrePalette.textSecondary)
                    Text(state.step.title)
                        .font(.title)
                        .fixedSize(horizontal: false, vertical: true)
                        .accessibilityAddTraits(.isHeader)
                    Text(state.step.message)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            AdaptiveRow {
                Button("Skip") { state.skip(); finishIfDone() }.frame(minHeight: 44)
                Spacer()
                if state.canGoBack {
                    Button("Back") { state.back() }.frame(minHeight: 44)
                }
                Button(state.primaryLabel) { state.next(); finishIfDone() }
                    .buttonStyle(.borderedProminent)
                    .frame(minHeight: 44)
            }
        }
        .padding(24)
        .ingrePageColours()
    }

    private func finishIfDone() {
        if state.finished { onFinish() }
    }
}
