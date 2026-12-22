import type { LibraryIngredient } from '../../types/library'
import { amountText } from '../shopping/shoppingList'

/*
 * The serving scaler (A.8): pure functions that turn recipe amounts from one number of
 * servings into another. No state, no storage; the same input always gives the same output.
 */

/** One ingredient amount in its recipe unit, as the scaler reads and returns it. */
export interface ScalableLine {
  readonly ingredientId: string
  readonly name: string
  readonly item: LibraryIngredient | null
  /** 0 when removed from the recipe */
  readonly quantity: number
  readonly measure: string
}

const usable = (servings: number): boolean =>
  Number.isFinite(servings) && servings > 0

/**
 * `quantity` scaled from `fromServings` to `toServings`: 2 to 4 doubles it. Servings that
 * are not a positive number leave the quantity as it is; a quantity that is not a real,
 * positive number gives 0. Not rounded, so fractions stay exact until they are shown.
 */
export const scaleQuantity = (
  quantity: number,
  fromServings: number,
  toServings: number
): number => {
  if (!Number.isFinite(quantity) || quantity < 0) return 0
  if (!usable(fromServings) || !usable(toServings)) return quantity
  return (quantity * toServings) / fromServings
}

/** Every line still used, scaled; each keeps its unit. */
export const scaledLines = <T extends ScalableLine>(
  lines: readonly T[],
  fromServings: number,
  toServings: number
): T[] =>
  lines
    .filter((line) => line.quantity > 0)
    .map((line) => ({
      ...line,
      quantity: scaleQuantity(line.quantity, fromServings, toServings)
    }))

/** A scaled amount in its unit, as the app writes recipe amounts: "300 g", "tbsp 1½", "½ onion". */
export const scaledAmountText = (line: ScalableLine): string =>
  amountText(line.quantity, line.measure, line.item)
