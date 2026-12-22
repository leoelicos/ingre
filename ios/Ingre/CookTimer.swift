import ActivityKit
import Foundation
import IngreCore
import SwiftUI


/// C.3: starts and stops the cook timer Live Activity. Starting does nothing if Live Activities are off in Settings.
enum CookTimerLiveActivities {
    static func start(recipeName: String, minutes: Int, now: Date = Date()) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        stopAll()
        let state = CookTimerState.starting(minutes: minutes, now: now)
        let content = ActivityContent(
            state: CookTimerActivityAttributes.ContentState(state),
            staleDate: state.endsAt
        )
        _ = try? Activity.request(
            attributes: CookTimerActivityAttributes(recipeName: recipeName),
            content: content,
            pushType: nil
        )
    }

    static func stopAll() {
        let ids = Set(Activity<CookTimerActivityAttributes>.activities.map(\.id))
        guard !ids.isEmpty else { return }
        Task {
            for activity in Activity<CookTimerActivityAttributes>.activities where ids.contains(activity.id) {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
    }
}

/// C.3: a small timer control shown only with the cook timer flag.
struct CookTimerControl: View {
    @State private var minutes = 5
    @State private var running = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Cook timer").font(.title2).accessibilityAddTraits(.isHeader)
            Stepper("\(minutes) min", value: $minutes, in: CookTimerState.minMinutes...CookTimerState.maxMinutes)
                .frame(minHeight: 44)
                .accessibilityLabel("Timer minutes")
                .accessibilityValue("\(minutes) min")
            AdaptiveRow {
                Button("Start cook timer") {
                    CookTimerLiveActivities.start(recipeName: "Cook timer", minutes: minutes)
                    running = true
                }
                .frame(minHeight: 44)
                Button("Stop cook timer") {
                    CookTimerLiveActivities.stopAll()
                    running = false
                }
                .disabled(!running)
                .frame(minHeight: 44)
            }
        }
    }
}
