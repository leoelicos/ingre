import AppIntents
import Foundation
import IngreCore

/// C.9: items added through Siri or Shortcuts wait here until the app shows them.
enum PendingShoppingItems {
    static func add(_ item: String) {
        let pending = addShoppingListItem(decodePendingShoppingItems(UserDefaults.standard.data(forKey: pendingShoppingItemsKey)), item)
        if let data = try? JSONEncoder().encode(pending) {
            UserDefaults.standard.set(data, forKey: pendingShoppingItemsKey)
        }
    }

    /// Returns the pending items and clears them.
    static func takeAll() -> [String] {
        let pending = decodePendingShoppingItems(UserDefaults.standard.data(forKey: pendingShoppingItemsKey))
        UserDefaults.standard.removeObject(forKey: pendingShoppingItemsKey)
        return pending
    }
}

/// C.9: "Add milk to shopping list".
struct AddToShoppingListIntent: AppIntent {
    static let title: LocalizedStringResource = "Add to shopping list"
    static let description = IntentDescription("Adds an item to the Extra list in INGRE.")

    @Parameter(title: "Item")
    var item: String

    static var parameterSummary: some ParameterSummary {
        Summary("Add \(\.$item) to shopping list")
    }

    func perform() async throws -> some IntentResult & ProvidesDialog {
        let clean = item.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else {
            return .result(dialog: "Which item should I add?")
        }
        PendingShoppingItems.add(clean)
        return .result(dialog: "Added \(clean) to your shopping list.")
    }
}

struct IngreAppShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: AddToShoppingListIntent(),
            // String parameters cannot appear in phrases; Siri asks for the item.
            phrases: [
                "Add to my shopping list in \(.applicationName)",
                "Add an item to \(.applicationName)",
            ],
            shortTitle: "Add to shopping list",
            systemImageName: "cart.badge.plus"
        )
    }
}
