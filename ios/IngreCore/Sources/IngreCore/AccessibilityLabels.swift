import Foundation

/// C.14: words for VoiceOver where the visible text is only a number or a short button name.
/// Portions run from 1 to 12 (`clampPortions`).

/// "1 portion", "4 portions": the number beside the Fewer and More buttons.
public func portionsLabel(_ portions: Int) -> String {
    portions == 1 ? "1 portion" : "\(portions) portions"
}

/// What the Fewer and More portions buttons will do, or why they cannot.
public func portionsButtonHint(more: Bool, portions: Int) -> String {
    if more {
        if portions >= 12 { return "Already at the most, \(portionsLabel(12))" }
        return "Raises the portions to \(portions + 1)"
    }
    if portions <= 1 { return "Already at the fewest, \(portionsLabel(1))" }
    return "Lowers the portions to \(portions - 1)"
}

/// "Expanded" or "Collapsed": the state of a control that shows and hides content,
/// such as a recipe row or the Explore section.
public func disclosureValue(expanded: Bool) -> String {
    expanded ? "Expanded" : "Collapsed"
}

/// What tapping a recipe row will do.
public func recipeDisclosureHint(expanded: Bool) -> String {
    expanded ? "Hides the ingredients and portions" : "Shows the ingredients and portions"
}

/// What tapping the Explore toggle will do.
public func exploreToggleHint(open: Bool) -> String {
    open ? "Hides the search and recipe suggestions" : "Shows the search and recipe suggestions"
}
