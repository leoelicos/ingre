import { libIngredient, libRecipe } from '../../../test/fixtures'
import { NO_PERSONAL } from '../../profile/personal'
import { dietRecipes, stricterDiet, withDiet } from '../dietFilter'

const items = [
  libIngredient({ id: 'beef-mince' }),
  libIngredient({ id: 'cooked-prawns' }),
  libIngredient({ id: 'butter', allergens: ['milk'] }),
  libIngredient({ id: 'carrot' })
]
const recipe = (id: string, ...ids: string[]) =>
  libRecipe({
    id,
    ingredients: ids.map((ingredientId) => ({
      ingredientId,
      quantity: 1,
      measure: 'g'
    }))
  })

describe('Feature: Dietary filter on the existing diet tags (A.14)', () => {
  it('Scenario: the stricter of two diets wins', () => {
    expect(stricterDiet('none', 'vegetarian')).toBe('vegetarian')
    expect(stricterDiet('vegan', 'pescatarian')).toBe('vegan')
    expect(stricterDiet('pescatarian', 'pescatarian')).toBe('pescatarian')
  })

  it('Scenario: a picked diet is added to the profile locks, never loosening them', () => {
    const locked = {
      ...NO_PERSONAL,
      locks: { allergens: ['milk'], diet: 'vegetarian' as const }
    }
    expect(withDiet(locked, 'none')).toBe(locked)
    expect(withDiet(locked, 'pescatarian')).toBe(locked)
    expect(withDiet(locked, 'vegan').locks).toEqual({
      allergens: ['milk'],
      diet: 'vegan'
    })
    expect(withDiet(NO_PERSONAL, 'vegetarian').locks.diet).toBe('vegetarian')
  })

  it('Scenario: the same locks as the profile decide which recipes fit', () => {
    const recipes = [
      recipe('stew', 'beef-mince', 'carrot'),
      recipe('curry', 'cooked-prawns', 'carrot'),
      recipe('mash', 'butter', 'carrot'),
      recipe('salad', 'carrot')
    ]
    const ids = (diet: Parameters<typeof dietRecipes>[2]) =>
      dietRecipes(recipes, items, diet).map((r) => r.id)
    expect(ids('none')).toEqual(['stew', 'curry', 'mash', 'salad'])
    expect(ids('pescatarian')).toEqual(['curry', 'mash', 'salad'])
    expect(ids('vegetarian')).toEqual(['mash', 'salad'])
    expect(ids('vegan')).toEqual(['salad'])
  })
})
