import Foundation

/// C.18: allergen badges. Worked out from the catalogue each time, never stored per recipe, and
/// worded as the web does ("Contains: milk, tree nut (almond)"). Behind a flag, off by default,
/// because the phone page has had no badges since #191 and #195.

/// `-IngreBadges YES` or the INGRE_BADGES condition turns allergen badges on.
public func badgesEnabled(arguments: [String], compiledIn: Bool = false) -> Bool {
    if compiledIn { return true }
    guard let index = arguments.firstIndex(of: "-IngreBadges"), index + 1 < arguments.count else { return false }
    return ["YES", "1", "true"].contains(arguments[index + 1])
}

/// Unique, lowercased, alphabetical allergens of these catalogue ingredients. An id the catalogue
/// does not know adds none.
public func recipeAllergens(ingredientIds: [String], catalogue: [CatalogIngredient]) -> [String] {
    let ids = Set(ingredientIds)
    let all = catalogue.filter { ids.contains($0.id) }.flatMap { $0.allergens.map { $0.lowercased() } }
    return Array(Set(all)).sorted()
}

/// "Contains: milk, tree nut (almond)"; an empty string when there are none.
public func containsLine(_ allergens: [String]) -> String {
    allergens.isEmpty ? "" : "Contains: " + allergens.joined(separator: ", ")
}
