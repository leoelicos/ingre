import { useTestDb } from '../test-utils/pg'
import { saveTestRecipe } from '../test-utils/recipes'
import { insertUser } from '../test-utils/users'
import { RecipeApi } from './recipe'
import { UserApi } from './user'

jest.setTimeout(60000)

const sql = useTestDb()
const recipeApi = new RecipeApi()
const userApi = new UserApi()

const line = (name: string) => ({
  name,
  category: 'Produce',
  ingredientId: null
})

/** The fixtures: a user who saved four recipes, and a stranger who saved one. */
const fixtures = async () => {
  const owner = await insertUser({ email: 'owner@example.com' })
  const stranger = await insertUser({ email: 'stranger@example.com' })
  const save = async (userId: string, name: string, lines: string[]) => {
    const recipe = await saveTestRecipe({ name, lines: lines.map(line) })
    await userApi.addRecipeToUser({ userId, recipeId: recipe._id })
    return recipe._id
  }
  const ids = {
    cacciatore: await save(owner, 'Chicken cacciatore', [
      'Chicken thighs',
      'Tomatoes',
      'Onion'
    ]),
    tomatoChicken: await save(owner, 'Tomato chicken stew', [
      'Chicken breast',
      'Canned tomatoes'
    ]),
    salad: await save(owner, 'Chicken salad', ['Chicken breast', 'Lettuce']),
    soup: await save(owner, 'Tomato soup', ['Tomatoes', 'Cream']),
    strangers: await save(stranger, 'Stranger chicken tomato bake', [
      'Chicken',
      'Tomatoes'
    ])
  }
  return { owner, stranger, ids }
}

const names = (recipes: { name: string }[]) => recipes.map((r) => r.name)

describe('Feature: Natural-language recipe search by Postgres full text (A.7)', () => {
  it('Scenario: "chicken tomatoes" returns the saved recipes with both, by name or ingredient', async () => {
    const { owner } = await fixtures()
    const found = await recipeApi.searchSavedRecipes({
      userId: owner,
      query: 'chicken tomatoes'
    })
    expect(names(found).sort()).toEqual([
      'Chicken cacciatore',
      'Tomato chicken stew'
    ])
    expect(found[0]?.ingredients.length).toBeGreaterThan(0)
  })

  it('Scenario: a name match ranks above an ingredient-only match, and the order is stable', async () => {
    const { owner } = await fixtures()
    const first = await recipeApi.searchSavedRecipes({
      userId: owner,
      query: 'chicken tomatoes'
    })
    expect(names(first)).toEqual(['Tomato chicken stew', 'Chicken cacciatore'])
    for (let i = 0; i < 3; i++) {
      const again = await recipeApi.searchSavedRecipes({
        userId: owner,
        query: 'chicken tomatoes'
      })
      expect(names(again)).toEqual(names(first))
    }
  })

  it('Scenario: equal ranks break ties by name', async () => {
    const owner = await insertUser({ email: 'tie@example.com' })
    for (const name of ['Pear tart', 'Pear crumble']) {
      const recipe = await saveTestRecipe({ name, lines: [line('Flour')] })
      await userApi.addRecipeToUser({ userId: owner, recipeId: recipe._id })
    }
    const found = await recipeApi.searchSavedRecipes({
      userId: owner,
      query: 'pear'
    })
    expect(names(found)).toEqual(['Pear crumble', 'Pear tart'])
  })

  it('Scenario: plurals match singulars and a single word works', async () => {
    const { owner } = await fixtures()
    const found = await recipeApi.searchSavedRecipes({
      userId: owner,
      query: 'tomato'
    })
    expect(names(found).sort()).toEqual([
      'Chicken cacciatore',
      'Tomato chicken stew',
      'Tomato soup'
    ])
  })

  it('Scenario: another user’s recipes are never returned', async () => {
    const { stranger, owner } = await fixtures()
    const mine = await recipeApi.searchSavedRecipes({
      userId: owner,
      query: 'bake'
    })
    expect(mine).toEqual([])
    const theirs = await recipeApi.searchSavedRecipes({
      userId: stranger,
      query: 'bake'
    })
    expect(names(theirs)).toEqual(['Stranger chicken tomato bake'])
  })

  it('Scenario: no match, a blank query and punctuation return nothing', async () => {
    const { owner } = await fixtures()
    for (const query of ['saffron', '', '   ', '!!! ??']) {
      expect(
        await recipeApi.searchSavedRecipes({ userId: owner, query })
      ).toEqual([])
    }
  })

  it('Scenario: the limit caps the results, and a bad limit is clamped', async () => {
    const { owner } = await fixtures()
    const one = await recipeApi.searchSavedRecipes({
      userId: owner,
      query: 'chicken',
      limit: 1
    })
    expect(one).toHaveLength(1)
    const clamped = await recipeApi.searchSavedRecipes({
      userId: owner,
      query: 'chicken',
      limit: -5
    })
    expect(clamped).toHaveLength(1)
    const huge = await recipeApi.searchSavedRecipes({
      userId: owner,
      query: 'chicken',
      limit: 5000
    })
    expect(huge).toHaveLength(3)
  })

  it('Scenario: the search vector follows a line added after the recipe', async () => {
    const owner = await insertUser({ email: 'late@example.com' })
    const recipe = await saveTestRecipe({
      name: 'Plain rice',
      lines: [line('Rice')]
    })
    await userApi.addRecipeToUser({ userId: owner, recipeId: recipe._id })
    expect(
      await recipeApi.searchSavedRecipes({ userId: owner, query: 'saffron' })
    ).toEqual([])
    await sql().exec(`
      insert into recipe_ingredients (recipe_id, position, ingredient_id, quantity, measure, name)
      select r.id, 9, i.id, 1, 'unit', 'Saffron'
      from recipes r, ingredients i where r.name = 'Plain rice' limit 1`)
    expect(
      names(
        await recipeApi.searchSavedRecipes({ userId: owner, query: 'saffron' })
      )
    ).toEqual(['Plain rice'])
    await sql().exec('delete from recipe_ingredients where position = 9')
    expect(
      await recipeApi.searchSavedRecipes({ userId: owner, query: 'saffron' })
    ).toEqual([])
  })

  it('Scenario: a GIN index backs the search column', async () => {
    const rows = await sql().query(
      `select indexdef from pg_indexes
       where tablename = 'recipes' and indexname = 'recipes_search_idx'`
    )
    expect(String(rows[0]?.['indexdef'])).toMatch(/USING gin \(search\)/i)
  })
})
