/*
 * A.14: the per-100 g nutrition table imported from USDA FoodData Central (public domain, CC0)
 * by scripts/import-usda-nutrition.mjs. Ingredients with no suitable USDA food have no row, and
 * the nutrition sum names them as not counted.
 */
import data from '../../data/nutrition-usda.json'
import type { Nutrients, NutritionTable } from './nutrition'

export interface UsdaRow {
  readonly fdcId: number
  readonly description: string
  readonly dataType: string
  readonly per100g: Nutrients
}

export interface UsdaNutrition {
  readonly source: string
  readonly ingredients: Readonly<Record<string, UsdaRow>>
  readonly unmatched: readonly string[]
}

export const USDA_NUTRITION: UsdaNutrition = data

/** The per-100 g table the nutrition sum reads, by catalogue ingredient id. */
export const usdaTable = (source: UsdaNutrition): NutritionTable =>
  Object.fromEntries(
    Object.entries(source.ingredients).map(([id, row]) => [id, row.per100g])
  )
