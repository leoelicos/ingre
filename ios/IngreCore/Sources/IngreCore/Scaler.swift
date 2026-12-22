import Foundation

/// The serving scaler (C.11): pure functions that turn recipe amounts from one number of
/// servings into another. They follow the web scaler (client/src/utils/servings/scale.ts, A.8)
/// exactly. No state and no storage; the same input always gives the same output.

private func usable(_ servings: Double) -> Bool { servings.isFinite && servings > 0 }

/// `quantity` scaled from `from` servings to `to` servings: 2 to 4 doubles it. Servings that
/// are not a positive number leave the quantity as it is; a quantity that is not a real,
/// non-negative number gives 0. Not rounded, so fractions stay exact until they are shown.
public func scaleQuantity(_ quantity: Double, from: Double, to: Double) -> Double {
    if !quantity.isFinite || quantity < 0 { return 0 }
    if !usable(from) || !usable(to) { return quantity }
    return (quantity * to) / from
}

/// Every line still used (quantity above 0), scaled; each keeps its unit.
public func scaledLines(_ lines: [Line], from: Double, to: Double) -> [Line] {
    lines
        .filter { $0.quantity > 0 }
        .map {
            Line(
                ingredientId: $0.ingredientId,
                name: $0.name,
                quantity: scaleQuantity($0.quantity, from: from, to: to),
                measure: $0.measure
            )
        }
}

/// A scaled amount in its unit, as the app writes recipe amounts: "300 g", "1½ tbsp".
public func scaledAmountText(_ line: Line, _ unit: CountUnit? = nil) -> String {
    formatQuantity(line.quantity, line.measure, unit)
}
