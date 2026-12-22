/*
 * Approximate nutrition (A.14): sums a per-100 g table over a recipe's lines. It holds no food
 * figures itself and never guesses one: a line with no table row, or no weight, is left out and named.
 */
import type {
  LibraryIngredient,
  LibraryRecipe,
  LibraryRecipeIngredient
} from '../../types/library'
import { convert, toBase } from '../shopping/units'

export interface Nutrients {
  readonly energyKcal: number
  readonly proteinG: number
  readonly fatG: number
  readonly carbsG: number
}

/** Nutrients per 100 g, by catalogue ingredient id. */
export type NutritionTable = Readonly<Record<string, Nutrients>>

export interface NutritionSum {
  readonly total: Nutrients
  readonly perServing: Nutrients
  /** how much of the recipe the sums cover */
  readonly coverage: {
    readonly counted: number
    readonly lines: number
    readonly missing: readonly string[]
  }
}

const NONE: Nutrients = { energyKcal: 0, proteinG: 0, fatG: 0, carbsG: 0 }
const KEYS = Object.keys(NONE) as (keyof Nutrients)[]

const round = (n: number): number => Math.round(n * 10) / 10

/** A recipe line in grams by the shopping list's own rules; null when its measure has no weight. */
export const recipeGrams = (
  line: LibraryRecipeIngredient,
  items: readonly LibraryIngredient[]
): number | null => {
  const item = items.find((i) => i.id === line.ingredientId) ?? {}
  const base = toBase(line.quantity, line.measure, item)
  return base === null ? null : convert(base, 'g', item)
}

const scaled = (n: Nutrients, by: number): Nutrients =>
  Object.fromEntries(
    KEYS.map((key) => [key, round(n[key] * by)])
  ) as unknown as Nutrients

export const sumNutrition = (
  recipe: LibraryRecipe,
  items: readonly LibraryIngredient[],
  table: NutritionTable
): NutritionSum => {
  const missing: string[] = []
  let total = NONE
  for (const line of recipe.ingredients) {
    const per100 = table[line.ingredientId]
    const grams = recipeGrams(line, items)
    if (per100 === undefined || grams === null) {
      missing.push(line.ingredientId)
      continue
    }
    total = Object.fromEntries(
      KEYS.map((key) => [key, total[key] + (per100[key] * grams) / 100])
    ) as unknown as Nutrients
  }
  const lines = recipe.ingredients.length
  return {
    total: scaled(total, 1),
    perServing: scaled(total, 1 / recipe.portions),
    coverage: { counted: lines - missing.length, lines, missing }
  }
}
