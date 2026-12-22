import SwiftUI
import IngreCore

/// C.19: the three-step first-run flow. It replaces the page until it is finished or skipped (no
/// sheet or overlay). Skip is on every step. It asks for no permission.
struct OnboardingView: View {
    let onFinish: () -> Void
    @State private var state = OnboardingState()

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(state.progress).font(.footnote)
            Text(state.step.title).font(.title).accessibilityAddTraits(.isHeader)
            Text(state.step.message)
            Spacer()
            HStack {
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
    }

    private func finishIfDone() {
        if state.finished { onFinish() }
    }
}
