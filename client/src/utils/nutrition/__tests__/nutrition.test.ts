import { libIngredient, libRecipe } from '../../../test/fixtures'
import { recipeGrams, sumNutrition } from '../nutrition'
import type { NutritionTable } from '../nutrition'

/* Made-up round numbers, for arithmetic only: they are test fixtures, not food data. */
const table: NutritionTable = {
  flour: { energyKcal: 300, proteinG: 10, fatG: 1, carbsG: 60 },
  oil: { energyKcal: 800, proteinG: 0, fatG: 90, carbsG: 0 }
}
const items = [
  libIngredient({ id: 'flour' }),
  libIngredient({ id: 'oil' }),
  libIngredient({ id: 'egg', approxGrams: 50 }),
  libIngredient({ id: 'garlic', measureGrams: { clove: 5 } }),
  libIngredient({ id: 'mystery' })
]
const line = (ingredientId: string, quantity: number, measure: string) => ({
  ingredientId,
  quantity,
  measure
})

describe('Feature: Approximate nutrition from a per-100 g table (A.14)', () => {
  it('Scenario: a line becomes grams by the same rules as the shopping list', () => {
    expect(recipeGrams(line('flour', 200, 'g'), items)).toBe(200)
    expect(recipeGrams(line('oil', 2, 'tbsp'), items)).toBe(40)
    expect(recipeGrams(line('egg', 2, 'whole'), items)).toBe(100)
    expect(recipeGrams(line('garlic', 3, 'clove'), items)).toBe(15)
    expect(recipeGrams(line('mystery', 1, 'pinch'), items)).toBeNull()
    expect(recipeGrams(line('mystery', 1, 'whole'), items)).toBeNull()
    expect(recipeGrams(line('unlisted', 1, 'g'), items)).toBe(1)
    expect(recipeGrams(line('unlisted', 1, 'whole'), items)).toBeNull()
  })

  it('Scenario: the same recipe always sums to the same totals, per serving too', () => {
    const recipe = libRecipe({
      portions: 2,
      ingredients: [line('flour', 200, 'g'), line('oil', 20, 'ml')]
    })
    const first = sumNutrition(recipe, items, table)
    expect(first).toEqual(sumNutrition(recipe, items, table))
    expect(first.total).toEqual({
      energyKcal: 760,
      proteinG: 20,
      fatG: 20,
      carbsG: 120
    })
    expect(first.perServing).toEqual({
      energyKcal: 380,
      proteinG: 10,
      fatG: 10,
      carbsG: 60
    })
    expect(first.coverage).toEqual({ counted: 2, lines: 2, missing: [] })
  })

  it('Scenario: lines with no table row or no weight are left out and named, never guessed', () => {
    const recipe = libRecipe({
      portions: 1,
      ingredients: [
        line('flour', 100, 'g'),
        line('egg', 1, 'whole'),
        line('mystery', 1, 'pinch')
      ]
    })
    const sum = sumNutrition(recipe, items, table)
    expect(sum.total.energyKcal).toBe(300)
    expect(sum.coverage).toEqual({
      counted: 1,
      lines: 3,
      missing: ['egg', 'mystery']
    })
  })

  it('Scenario: an empty table counts nothing', () => {
    const recipe = libRecipe({ ingredients: [line('flour', 100, 'g')] })
    const sum = sumNutrition(recipe, items, {})
    expect(sum.total).toEqual({
      energyKcal: 0,
      proteinG: 0,
      fatG: 0,
      carbsG: 0
    })
    expect(sum.coverage.counted).toBe(0)
  })
})
