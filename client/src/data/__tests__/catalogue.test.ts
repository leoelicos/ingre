import catalogue from '../ingredients.json'
import nutrition from '../nutrition-usda.json'
import priceData from '../prices.json'
import profileData from '../profiles.json'
import library from '../recipes.json'
import substitutionData from '../substitutions.json'

/* The recipe rules every catalogue recipe must pass (#103), checked on the shipped data */
const recipes: ReadonlyArray<Record<string, unknown>> = library.recipes
const ingredients = catalogue.ingredients
const ingredientIds = new Set(ingredients.map(({ id }) => id))
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

interface Line {
  readonly ingredientId: unknown
  readonly quantity: unknown
  readonly measure: unknown
}
const linesOf = (recipe: Record<string, unknown>): readonly Line[] =>
  recipe['ingredients'] as Line[]
const ids = recipes.map((recipe) => recipe['id'] as string)

describe('recipe catalogue (#103)', () => {
  it('ships recipes, each with ingredient lines', () => {
    expect(recipes.length).toBeGreaterThan(0)
    for (const recipe of recipes)
      expect(linesOf(recipe).length).toBeGreaterThan(0)
  })

  it.each(ids)('%s uses only ingredient ids from ingredients.json', (id) => {
    const recipe = recipes[ids.indexOf(id)] as Record<string, unknown>
    const unknown = linesOf(recipe)
      .map((line) => line.ingredientId)
      .filter((ingredientId) => !ingredientIds.has(ingredientId as string))
    expect(unknown).toEqual([])
  })

  it.each(ids)('%s gives every quantity as a finite number above 0', (id) => {
    const recipe = recipes[ids.indexOf(id)] as Record<string, unknown>
    const bad = linesOf(recipe).filter(
      ({ quantity }) =>
        typeof quantity !== 'number' ||
        !Number.isFinite(quantity) ||
        quantity <= 0
    )
    expect(bad).toEqual([])
  })

  it.each(ids)('%s is for 1 portion', (id) => {
    expect(recipes[ids.indexOf(id)]?.['portions']).toBe(1)
  })

  it.each(ids)('%s has no tags', (id) => {
    expect(recipes[ids.indexOf(id)]).not.toHaveProperty('tags')
  })

  it('has unique, well-formed recipe slugs, names, methods and non-duplicate ingredient lines', () => {
    expect(new Set(ids).size).toBe(ids.length)
    const names = recipes.map((r) => (r['name'] as string).trim().toLowerCase())
    expect(new Set(names).size).toBe(names.length)

    for (const recipe of recipes) {
      const id = recipe['id'] as string
      expect(id).toMatch(SLUG_PATTERN)
      const method = recipe['method'] as string[]
      expect(Array.isArray(method)).toBe(true)
      expect(method.length).toBeGreaterThan(0)
      for (const step of method) expect(step.trim().length).toBeGreaterThan(0)

      const lineIds = linesOf(recipe).map((l) => l.ingredientId as string)
      expect(new Set(lineIds).size).toBe(lineIds.length)
      for (const line of linesOf(recipe)) {
        expect(typeof line.measure).toBe('string')
        expect((line.measure as string).trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('ships ingredients with unique slugs, names, valid sold units and normalized allergens', () => {
    expect(ingredientIds.size).toBe(ingredients.length)
    const names = ingredients.map((i) => i.name.trim().toLowerCase())
    expect(new Set(names).size).toBe(names.length)

    for (const item of ingredients) {
      expect(item.id).toMatch(SLUG_PATTERN)
      expect(item.name.trim()).toBe(item.name)
      expect(item.sold.length).toBeGreaterThan(0)
      for (const pack of item.sold) {
        if (pack.size !== null) {
          expect(pack.size.amount).toBeGreaterThan(0)
          expect(['g', 'ml', 'count']).toContain(pack.size.unit)
        }
      }
      const lowerAllergens = item.allergens.map((a) => a.toLowerCase())
      expect(item.allergens).toEqual(lowerAllergens)
      expect(new Set(item.allergens).size).toBe(item.allergens.length)
    }
  })

  it('keeps prices, profiles, substitutions and USDA nutrition aligned with ingredients.json', () => {
    const prices = priceData.prices as Record<string, number>
    expect(Object.keys(prices).sort()).toEqual([...ingredientIds].sort())
    for (const value of Object.values(prices)) {
      expect(Number.isFinite(value) && value > 0).toBe(true)
    }

    const profileIds = profileData.profiles.map((p) => p.id)
    expect(profileIds.sort()).toEqual([...ingredientIds].sort())
    for (const profile of profileData.profiles) {
      for (const partner of profile.goesWith) {
        expect(ingredientIds.has(partner)).toBe(true)
        expect(partner).not.toBe(profile.id)
      }
    }

    const subs = substitutionData.substitutions as Record<string, string[]>
    for (const [id, swaps] of Object.entries(subs)) {
      expect(ingredientIds.has(id)).toBe(true)
      expect(swaps.length).toBeGreaterThan(0)
      for (const swap of swaps) {
        expect(ingredientIds.has(swap)).toBe(true)
        expect(swap).not.toBe(id)
      }
    }

    for (const id of nutrition.unmatched) {
      expect(ingredientIds.has(id)).toBe(true)
    }
    for (const [id, row] of Object.entries(nutrition.ingredients)) {
      expect(ingredientIds.has(id)).toBe(true)
      const { energyKcal, proteinG, carbsG, fatG } = row.per100g
      for (const val of [energyKcal, proteinG, carbsG, fatG]) {
        expect(Number.isFinite(val) && val >= 0).toBe(true)
      }
      expect(proteinG).toBeLessThanOrEqual(100)
      expect(carbsG).toBeLessThanOrEqual(100)
      expect(fatG).toBeLessThanOrEqual(100)
      expect(proteinG + carbsG + fatG).toBeLessThanOrEqual(105)
      expect(energyKcal).toBeLessThanOrEqual(950)
    }
  })
})
