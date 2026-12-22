import { libIngredient, libRecipe } from '../../../test/fixtures'
import { cookWithWhatYouHave, matchCount } from '../cookWith'

const items = ['rice', 'egg', 'onion', 'salt', 'beef'].map((id) =>
  libIngredient({ id, name: id, ...(id === 'salt' ? { staple: true } : {}) })
)
const recipe = (id: string, name: string, ...ids: string[]) =>
  libRecipe({
    id,
    name,
    ingredients: ids.map((ingredientId) => ({
      ingredientId,
      quantity: 1,
      measure: 'g'
    }))
  })
const recipes = [
  recipe('fried-rice', 'Fried rice', 'rice', 'egg', 'onion'),
  recipe('omelette', 'Omelette', 'egg', 'onion', 'salt'),
  recipe('steak', 'Steak', 'beef', 'salt'),
  recipe('plain-rice', 'Plain rice', 'rice', 'salt')
]

describe('Feature: Cook with what you have (A.19)', () => {
  it('Scenario: match count is how many of the recipe ingredients are in the inventory', () => {
    const have = new Set(['rice', 'egg'])
    expect(matchCount(recipes[0]!, have)).toBe(2)
    expect(matchCount(recipes[2]!, have)).toBe(0)
  })

  it('Scenario: recipes are sorted by match count, then fewest missing, then name', () => {
    const ranked = cookWithWhatYouHave(
      new Set(['rice', 'egg', 'onion']),
      recipes,
      items
    )
    expect(
      ranked.map((s) => [s.recipe.id, s.have.length, s.missing.length])
    ).toEqual([
      ['fried-rice', 3, 0],
      ['omelette', 2, 0],
      ['plain-rice', 1, 0]
    ])
  })

  it('Scenario: recipes that use nothing from the inventory are left out, and an empty inventory gives nothing', () => {
    expect(
      cookWithWhatYouHave(new Set(['beef']), recipes, items).map(
        (s) => s.recipe.id
      )
    ).toEqual(['steak'])
    expect(cookWithWhatYouHave(new Set(), recipes, items)).toEqual([])
  })

  it('Scenario: the same fixtures always give the same order', () => {
    const have = new Set(['egg', 'salt'])
    const once = cookWithWhatYouHave(have, recipes, items).map(
      (s) => s.recipe.id
    )
    expect(
      cookWithWhatYouHave(have, recipes, items).map((s) => s.recipe.id)
    ).toEqual(once)
    expect(once).toEqual(['omelette', 'plain-rice', 'steak', 'fried-rice'])
  })
})

describe('Feature: Cook with what you have from the bundled library (A.19)', () => {
  it('Scenario: with no recipes or catalogue given, it uses the bundled ones', () => {
    const ranked = cookWithWhatYouHave(new Set(['onion']))
    expect(ranked.length).toBeGreaterThan(0)
    expect(ranked.every((s) => s.have.some((i) => i.id === 'onion'))).toBe(true)
  })
})
