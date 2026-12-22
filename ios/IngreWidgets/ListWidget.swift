import Foundation
import IngreCore
import SwiftUI
import WidgetKit

/// C.4: reads the snapshot the app wrote to the App Group.
struct ListWidgetProvider: TimelineProvider {
    private func snapshot() -> ListWidgetSnapshot {
        ListWidgetSnapshot.decode(UserDefaults(suiteName: listWidgetAppGroup)?.data(forKey: listWidgetSnapshotKey))
    }

    func placeholder(in context: Context) -> ListWidgetTimelineEntry {
        ListWidgetTimelineEntry(date: Date(), snapshot: .empty)
    }

    func getSnapshot(in context: Context, completion: @escaping (ListWidgetTimelineEntry) -> Void) {
        completion(ListWidgetTimelineEntry(date: Date(), snapshot: context.isPreview ? .empty : snapshot()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<ListWidgetTimelineEntry>) -> Void) {
        let entries = listWidgetTimeline(snapshot: snapshot(), now: Date())
            .map { ListWidgetTimelineEntry(date: $0.date, snapshot: $0.snapshot) }
        completion(Timeline(entries: entries, policy: .never))
    }
}

struct ListWidgetTimelineEntry: TimelineEntry {
    let date: Date
    let snapshot: ListWidgetSnapshot
}

struct ListWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: ListWidgetTimelineEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            switch family {
            case .accessoryInline:
                Text(entry.snapshot.recipeLabel)
            case .accessoryCircular:
                Text("\(entry.snapshot.recipeCount)").font(.title2)
            default:
                Text("INGRE").font(.caption)
                Text(entry.snapshot.recipeLabel).font(.headline)
                if let next = entry.snapshot.nextRecipe {
                    Text(next).font(.caption).lineLimit(2)
                }
                if family != .accessoryRectangular {
                    Text(entry.snapshot.ingredientLabel).font(.caption2)
                }
            }
        }
        .containerBackground(.fill.tertiary, for: .widget)
    }
}

struct IngreListWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "IngreListWidget", provider: ListWidgetProvider()) { entry in
            ListWidgetView(entry: entry)
        }
        .configurationDisplayName("Shopping list")
        .description("How many recipes are on your list, and the next one.")
        .supportedFamilies([.systemSmall, .accessoryInline, .accessoryCircular, .accessoryRectangular])
    }
}

@main
struct IngreWidgetsBundle: WidgetBundle {
    var body: some Widget {
        IngreListWidget()
        CookTimerLiveActivity()
    }
}
