import Foundation
import IngreCore
import WidgetKit

/// C.4: writes the list snapshot to the App Group and asks the widget to reload.
enum ListWidgetSharing {
    static func publish(recipeNames: [String], ingredientCount: Int) {
        guard let defaults = UserDefaults(suiteName: listWidgetAppGroup) else { return }
        let snapshot = ListWidgetSnapshot.make(recipeNames: recipeNames, ingredientCount: ingredientCount)
        guard let data = try? JSONEncoder().encode(snapshot) else { return }
        defaults.set(data, forKey: listWidgetSnapshotKey)
        WidgetCenter.shared.reloadTimelines(ofKind: "IngreListWidget")
    }
}
