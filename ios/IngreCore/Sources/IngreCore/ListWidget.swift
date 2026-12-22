// C.4: Home Screen and Lock Screen list widget. Shared, testable snapshot and timeline logic.
import Foundation

/// The App Group the app and the widget extension share.
public let listWidgetAppGroup = "group.com.leoelicos.ingre"
/// The key of the snapshot inside the App Group's defaults.
public let listWidgetSnapshotKey = "listWidgetSnapshot"

/// What the widget shows: how many recipes and ingredients are on the list, and the next recipe.
public struct ListWidgetSnapshot: Codable, Equatable, Sendable {
    public let recipeCount: Int
    public let ingredientCount: Int
    public let nextRecipe: String?

    public static let empty = ListWidgetSnapshot(recipeCount: 0, ingredientCount: 0, nextRecipe: nil)

    public init(recipeCount: Int, ingredientCount: Int, nextRecipe: String?) {
        self.recipeCount = recipeCount
        self.ingredientCount = ingredientCount
        self.nextRecipe = nextRecipe
    }

    public static func make(recipeNames: [String], ingredientCount: Int) -> ListWidgetSnapshot {
        ListWidgetSnapshot(
            recipeCount: recipeNames.count,
            ingredientCount: ingredientCount,
            nextRecipe: recipeNames.sorted().first
        )
    }

    /// Missing or unreadable data shows as an empty list.
    public static func decode(_ data: Data?) -> ListWidgetSnapshot {
        guard let data, let snapshot = try? JSONDecoder().decode(ListWidgetSnapshot.self, from: data) else {
            return .empty
        }
        return snapshot
    }

    public var recipeLabel: String {
        switch recipeCount {
        case 0: return "No recipes yet"
        case 1: return "1 recipe"
        default: return "\(recipeCount) recipes"
        }
    }

    public var ingredientLabel: String {
        ingredientCount == 1 ? "1 ingredient" : "\(ingredientCount) ingredients"
    }
}

/// One timeline entry for the widget.
public struct ListWidgetEntry: Equatable, Sendable {
    public let date: Date
    public let snapshot: ListWidgetSnapshot

    public init(date: Date, snapshot: ListWidgetSnapshot) {
        self.date = date
        self.snapshot = snapshot
    }
}

/// The list only changes when the app changes it, so the timeline is one entry and the app reloads it.
public func listWidgetTimeline(snapshot: ListWidgetSnapshot, now: Date) -> [ListWidgetEntry] {
    [ListWidgetEntry(date: now, snapshot: snapshot)]
}
