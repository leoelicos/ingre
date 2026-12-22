import ActivityKit
import Foundation
import IngreCore
import SwiftUI
import WidgetKit


private struct CookTimerLockScreenView: View {
    let context: ActivityViewContext<CookTimerActivityAttributes>

    var body: some View {
        HStack {
            VStack(alignment: .leading) {
                Text("Cook timer").font(.caption)
                Text(context.attributes.recipeName).font(.headline)
            }
            Spacer()
            Text(timerInterval: context.state.range, countsDown: true)
                .font(.title)
                .monospacedDigit()
                .multilineTextAlignment(.trailing)
        }
        .padding()
    }
}

struct CookTimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: CookTimerActivityAttributes.self) { context in
            CookTimerLockScreenView(context: context)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text(context.attributes.recipeName).font(.headline)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(timerInterval: context.state.range, countsDown: true)
                        .monospacedDigit()
                        .multilineTextAlignment(.trailing)
                }
            } compactLeading: {
                Image(systemName: "timer")
            } compactTrailing: {
                Text(timerInterval: context.state.range, countsDown: true)
                    .monospacedDigit()
                    .frame(maxWidth: 44)
            } minimal: {
                Image(systemName: "timer")
            }
        }
    }
}

@main
struct IngreWidgetsBundle: WidgetBundle {
    var body: some Widget {
        CookTimerLiveActivity()
    }
}
