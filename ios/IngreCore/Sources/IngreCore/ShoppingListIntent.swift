// C.9: Siri and App Intents. The domain function behind "Add milk to shopping list".
import Foundation

/// The key of the items added by shortcuts and not yet shown in the app.
public let pendingShoppingItemsKey = "pendingShoppingItems"

/// Adds an item to the shopping list extras, trimmed, skipping blanks and names already there (ignoring case).
public func addShoppingListItem(_ items: [String], _ item: String) -> [String] {
    let clean = item.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !clean.isEmpty else { return items }
    if items.contains(where: { $0.lowercased() == clean.lowercased() }) { return items }
    return items + [clean]
}

/// Reads the pending items. Missing or unreadable data gives none.
public func decodePendingShoppingItems(_ data: Data?) -> [String] {
    guard let data, let items = try? JSONDecoder().decode([String].self, from: data) else { return [] }
    return items
}

/// Adds each pending item to the list with the same rules.
public func mergePendingShoppingItems(existing: [String], pending: [String]) -> [String] {
    pending.reduce(existing) { addShoppingListItem($0, $1) }
}

/// C.9: shortcut items are picked up only with the flag; `-IngreSiri YES` (UI tests) or the INGRE_SIRI condition.
public func siriShortcutsEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreSiri"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}
