import Foundation

/// C.18: approximate nutrition badges for picked recipes, from the USDA FoodData Central per-100 g
/// table shared with A.14 (#341, client/src/data/nutrition-usda.json, copied unchanged into
/// Resources/nutrition-usda.json). Mirrors client/src/utils/nutrition/nutrition.ts: it holds no food
/// figures itself and never guesses one. A line with no table row, or no weight, is left out and named.
/// Behind the `-IngreBadges YES` flag, off by default, with the allergen badges.

/// "Approximate values from USDA FoodData Central", the same disclaimer as the web.
public let nutritionDisclaimer = "Approximate values from USDA FoodData Central"

public struct Nutrients: Equatable, Sendable {
    public let energyKcal: Double
    public let proteinG: Double
    public let fatG: Double
    public let carbsG: Double
    public init(energyKcal: Double, proteinG: Double, fatG: Double, carbsG: Double) {
        self.energyKcal = energyKcal
        self.proteinG = proteinG
        self.fatG = fatG
        self.carbsG = carbsG
    }
}

/// Nutrients per 100 g, by catalogue ingredient id.
public typealias NutritionTable = [String: Nutrients]

/// One row of the USDA table, with the USDA food it was copied from.
public struct UsdaRow: Equatable, Sendable {
    public let fdcId: Int
    public let description: String
    public let dataType: String
    public let per100g: Nutrients
    public init(fdcId: Int, description: String, dataType: String, per100g: Nutrients) {
        self.fdcId = fdcId
        self.description = description
        self.dataType = dataType
        self.per100g = per100g
    }
}

public struct UsdaNutrition: Equatable, Sendable {
    public let source: String
    public let rows: [String: UsdaRow]
    /// Ingredients with no suitable USDA food. They have no row and are never given a value.
    public let unmatched: [String]
    public init(source: String, rows: [String: UsdaRow], unmatched: [String]) {
        self.source = source
        self.rows = rows
        self.unmatched = unmatched
    }
    public var table: [String: UsdaRow] { rows }
    public var per100g: NutritionTable { rows.mapValues(\.per100g) }
}

private func number(_ value: Any?) -> Double? {
    (value as? NSNumber)?.doubleValue
}

private func nutrients(_ value: Any?) -> Nutrients? {
    guard let raw = value as? [String: Any],
          let kcal = number(raw["energyKcal"]),
          let protein = number(raw["proteinG"]),
          let fat = number(raw["fatG"]),
          let carbs = number(raw["carbsG"]) else { return nil }
    return Nutrients(energyKcal: kcal, proteinG: protein, fatG: fat, carbsG: carbs)
}

/// Reads the USDA table. A row without all four nutrients is dropped, never filled in.
public func parseUsdaNutrition(_ json: String) -> UsdaNutrition? {
    guard let data = json.data(using: .utf8),
          let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
          let ingredients = object["ingredients"] as? [String: Any] else { return nil }
    var rows: [String: UsdaRow] = [:]
    for (id, value) in ingredients {
        guard let row = value as? [String: Any], let per100g = nutrients(row["per100g"]) else { continue }
        rows[id] = UsdaRow(
            fdcId: (row["fdcId"] as? NSNumber)?.intValue ?? 0,
            description: (row["description"] as? String) ?? "",
            dataType: (row["dataType"] as? String) ?? "",
            per100g: per100g
        )
    }
    return UsdaNutrition(
        source: (object["source"] as? String) ?? "",
        rows: rows,
        unmatched: (object["unmatched"] as? [Any])?.compactMap { $0 as? String } ?? []
    )
}

/// The USDA table bundled with IngreCore; nil if the resource is missing or unreadable.
public func bundledUsdaNutrition() -> UsdaNutrition? {
    guard let url = Bundle.module.url(forResource: "nutrition-usda", withExtension: "json", subdirectory: "Resources")
            ?? Bundle.module.url(forResource: "nutrition-usda", withExtension: "json"),
          let text = try? String(contentsOf: url, encoding: .utf8) else { return nil }
    return parseUsdaNutrition(text)
}

public struct NutritionSum: Equatable, Sendable {
    public let total: Nutrients
    public let perServing: Nutrients
    /// how much of the recipe the sums cover
    public let counted: Int
    public let lines: Int
    /// ingredient ids left out: no USDA row, or no weight for the measure
    public let uncounted: [String]
    public var disclaimer: String { nutritionDisclaimer }
    public init(total: Nutrients, perServing: Nutrients, counted: Int, lines: Int, uncounted: [String]) {
        self.total = total
        self.perServing = perServing
        self.counted = counted
        self.lines = lines
        self.uncounted = uncounted
    }
}

/// Recipe measures that map directly onto a base unit (Australian spoons/cups): amount and unit.
private let measureToBase: [String: (Double, String)] = [
    "g": (1, "g"), "g tin": (1, "g"), "ml": (1, "ml"), "ml tin": (1, "ml"),
    "tsp": (5, "ml"), "tbsp": (20, "ml"), "cup": (250, "ml"),
    "whole": (1, "count"), "bunch": (1, "count"),
]

/// A recipe line in grams by the shopping list's own rules (toBase then convert, g and ml equal);
/// nil when its measure has no weight.
public func nutritionGrams(ingredientId: String, quantity: Double, measure: String, catalogue: [CatalogIngredient]) -> Double? {
    let item = catalogue.first { $0.id == ingredientId }
    let amount: Double
    let unit: String
    if let direct = measureToBase[measure] {
        amount = quantity * direct.0
        unit = direct.1
    } else if let grams = item?.measureGrams[measure] {
        amount = quantity * grams
        unit = "g"
    } else {
        return nil
    }
    if unit == "g" || unit == "ml" { return amount }
    guard let each = item?.approxGrams else { return nil }
    return unit == "count" ? amount * each : amount / each
}

private func roundTenth(_ n: Double) -> Double {
    (n * 10).rounded() / 10
}

/// Sums the per-100 g table over a recipe's lines. Portions below 1 count as 1.
public func sumNutrition(lines: [CatalogLine], portions: Int, catalogue: [CatalogIngredient], table: NutritionTable) -> NutritionSum {
    var uncounted: [String] = []
    var kcal = 0.0, protein = 0.0, fat = 0.0, carbs = 0.0
    for line in lines {
        guard let per100 = table[line.ingredientId],
              let grams = nutritionGrams(ingredientId: line.ingredientId, quantity: line.quantity, measure: line.measure, catalogue: catalogue) else {
            uncounted.append(line.ingredientId)
            continue
        }
        kcal += per100.energyKcal * grams / 100
        protein += per100.proteinG * grams / 100
        fat += per100.fatG * grams / 100
        carbs += per100.carbsG * grams / 100
    }
    let servings = Double(max(portions, 1))
    func scaled(_ by: Double) -> Nutrients {
        Nutrients(energyKcal: roundTenth(kcal * by), proteinG: roundTenth(protein * by), fatG: roundTenth(fat * by), carbsG: roundTenth(carbs * by))
    }
    return NutritionSum(
        total: scaled(1),
        perServing: scaled(1 / servings),
        counted: lines.count - uncounted.count,
        lines: lines.count,
        uncounted: uncounted
    )
}

/// The same sum for a picked copy on the Recipes list, whose lines are already scaled to its portions.
public func sumNutrition(copy: StoredRecipe, catalogue: [CatalogIngredient], table: NutritionTable) -> NutritionSum {
    sumNutrition(
        lines: copy.lines.map { CatalogLine(ingredientId: $0.ingredientId, quantity: $0.quantity, measure: $0.measure) },
        portions: copy.portions,
        catalogue: catalogue,
        table: table
    )
}

/// A number as JavaScript prints it: 668, 10.5.
private func plain(_ n: Double) -> String {
    n == n.rounded() && abs(n) < 1e15 ? String(Int(n)) : String(n)
}

/// The web's wording: "Per serving: …", then "Based on … ; not counted: …" when something was left
/// out, then the disclaimer.
public func nutritionBadgeLines(_ sum: NutritionSum, names: [String: String]) -> [String] {
    let p = sum.perServing
    var lines = ["Per serving: \(plain(p.energyKcal)) kcal, protein \(plain(p.proteinG)) g, fat \(plain(p.fatG)) g, carbs \(plain(p.carbsG)) g"]
    if !sum.uncounted.isEmpty {
        let items = sum.uncounted.map { names[$0] ?? $0 }.joined(separator: ", ")
        lines.append("Based on \(sum.counted) of \(sum.lines) ingredients; not counted: \(items)")
    }
    lines.append(nutritionDisclaimer)
    return lines
}
