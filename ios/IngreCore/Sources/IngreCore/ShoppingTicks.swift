import Foundation

/// C.16: which shopping-list lines are ticked off, keyed by `ShopLine.key`.
/// Ticking a line on is the "complete" moment that gets the medium tap.
public struct ShoppingTicks: Equatable, Sendable {
    public private(set) var checkedKeys: Set<String>

    public init(checkedKeys: Set<String> = []) {
        self.checkedKeys = checkedKeys
    }

    public func isChecked(_ key: String) -> Bool {
        checkedKeys.contains(key)
    }

    /// Flips one line. Returns `.completed` only when the line goes from unchecked to checked.
    @discardableResult
    public mutating func toggle(_ key: String) -> HapticEvent? {
        if checkedKeys.contains(key) {
            checkedKeys.remove(key)
            return nil
        }
        checkedKeys.insert(key)
        return .completed
    }

    /// Flips one line and plays the completion tap only when it becomes checked.
    /// The player stays silent when haptics are off.
    public mutating func toggle(_ key: String, player: HapticPlayer) {
        if let event = toggle(key) {
            player.play(event)
        }
    }

    /// Drops ticks for lines that are no longer on the list, so a line that comes back starts unchecked.
    public mutating func keepOnly(_ keys: Set<String>) {
        checkedKeys.formIntersection(keys)
    }
}

/// VoiceOver value for a shopping-list line.
public func shoppingTickValue(checked: Bool) -> String {
    checked ? "Checked" : "Not checked"
}

/// VoiceOver hint for a shopping-list line.
public func shoppingTickHint(checked: Bool) -> String {
    checked ? "Marks this item as not bought" : "Marks this item as bought"
}
