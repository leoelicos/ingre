import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ingredientData from '../../../data/ingredients.json'
import { library } from '../../library/recipeLibrary'
import { sumNutrition } from '../nutrition'
import { USDA_NUTRITION, usdaTable } from '../usdaNutrition'

const repo = join(__dirname, '../../../../..')
const used = new Set(
  library.flatMap((recipe) =>
    recipe.ingredients.map((line) => line.ingredientId)
  )
)

describe('Feature: Approximate nutrition from USDA FoodData Central (A.14)', () => {
  it('Scenario: the data file is attributed to USDA FoodData Central and every row cites its fdcId', () => {
    expect(USDA_NUTRITION.source).toBe('USDA FoodData Central')
    const rows = Object.values(USDA_NUTRITION.ingredients)
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(Number.isInteger(row.fdcId)).toBe(true)
      expect(['Foundation', 'SR Legacy']).toContain(row.dataType)
      expect(row.description.length).toBeGreaterThan(0)
      for (const v of Object.values(row.per100g)) {
        expect(typeof v).toBe('number')
        expect(v).toBeGreaterThanOrEqual(0)
      }
      expect(Object.keys(row.per100g).sort()).toEqual([
        'carbsG',
        'energyKcal',
        'fatG',
        'proteinG'
      ])
    }
  })

  it('Scenario: every recipe ingredient is either imported or listed as unmatched, never both', () => {
    const imported = new Set(Object.keys(USDA_NUTRITION.ingredients))
    for (const id of used) {
      expect(imported.has(id) !== USDA_NUTRITION.unmatched.includes(id)).toBe(
        true
      )
    }
    for (const id of imported) expect(used.has(id)).toBe(true)
  })

  it('Scenario: the table gives per-100 g values by ingredient id, and nothing for unmatched ones', () => {
    const table = usdaTable(USDA_NUTRITION)
    expect(table['onion']).toEqual({
      energyKcal: 40,
      proteinG: 1.1,
      fatG: 0.1,
      carbsG: 9.34
    })
    expect(table['olive-oil']?.energyKcal).toBe(884)
    expect(table['haloumi']).toBeUndefined()
  })

  it('Scenario: a fully matched recipe sums to a positive total with every line counted', () => {
    const recipe = library.find((r) => r.id === 'spaghetti-bolognese')!
    const items = (ingredientData as { ingredients: { id: string }[] })
      .ingredients
    const withItems = sumNutrition(
      recipe,
      items as never,
      usdaTable(USDA_NUTRITION)
    )
    expect(withItems.coverage).toEqual({
      counted: recipe.ingredients.length,
      lines: recipe.ingredients.length,
      missing: []
    })
    expect(withItems.total.energyKcal).toBeGreaterThan(0)
  })

  it('Scenario: the import script and its hand-made map are in the repo and agree with the data file', () => {
    const script = readFileSync(
      join(repo, 'scripts/import-usda-nutrition.mjs'),
      'utf8'
    )
    expect(script).toContain('fdc.nal.usda.gov/fdc-datasets')
    const map = JSON.parse(
      readFileSync(join(repo, 'scripts/usda-nutrition-map.json'), 'utf8')
    ) as { matches: Record<string, { fdcId: number }>; unmatched: string[] }
    for (const [id, row] of Object.entries(USDA_NUTRITION.ingredients)) {
      expect(map.matches[id]?.fdcId).toBe(row.fdcId)
    }
    expect(map.unmatched).toEqual(USDA_NUTRITION.unmatched)
  })
})
