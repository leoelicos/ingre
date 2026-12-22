import Foundation

/// The static ingredient substitution map (C.12). It reads the same JSON file as the web
/// (client/src/data/substitutions.json, A.5): catalogue id -> 2 to 3 catalogue ids that can
/// stand in for it. Nothing is fetched, generated or guessed.
public typealias SubstitutionMap = [String: [String]]

/// What the map says for one ingredient: its substitutes, or a message when it knows none.
public struct Substitutes: Equatable, Sendable {
    public let substitutes: [CatalogIngredient]
    public let message: String?
    public init(substitutes: [CatalogIngredient], message: String?) {
        self.substitutes = substitutes
        self.message = message
    }
}

public let noSubstitutesMessage = "No substitutes known for this ingredient."

/// Reads `{"substitutions": {"butter": ["olive-oil", ...]}}`. Anything else gives an empty map;
/// an entry that is not a list of strings is dropped, and non-string items inside a list are skipped.
public func parseSubstitutions(_ json: String) -> SubstitutionMap {
    guard let data = json.data(using: .utf8),
          let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
          let rows = object["substitutions"] as? [String: Any] else { return [:] }
    var map: SubstitutionMap = [:]
    for (id, value) in rows {
        if let list = value as? [Any] { map[id] = list.compactMap { $0 as? String } }
    }
    return map
}

/// Whether the map has an entry for this catalogue id.
public func hasSubstitutes(_ id: String, map: SubstitutionMap) -> Bool { map[id] != nil }

/// The substitutes for a catalogue id, as catalogue items, nearest first. An unknown id gives
/// none and a message. A substitute the catalogue lacks is left out.
public func substitutesFor(_ id: String, catalogue: [CatalogIngredient], map: SubstitutionMap) -> Substitutes {
    guard let ids = map[id] else { return Substitutes(substitutes: [], message: noSubstitutesMessage) }
    let found = ids.flatMap { subId in catalogue.filter { $0.id == subId } }
    return Substitutes(substitutes: found, message: nil)
}
