import { poolConfigOf } from '../../config/connection'
import { CategoryApi, MAX_CATEGORIES_LIST } from '../datasources/category'
import {
  HouseholdApi,
  MAX_HOUSEHOLD_ITEMS_LIST
} from '../datasources/household'
import { IngredientApi } from '../datasources/ingredient'
import { InventoryApi, MAX_INVENTORY_LIST } from '../datasources/inventory'
import { MealPlanApi, MAX_MEAL_PLAN_ENTRIES } from '../datasources/mealPlan'
import { RecipeApi } from '../datasources/recipe'
import { MAX_SAVED_RECIPES_LIST, UserApi } from '../datasources/user'
import { createSaveIngredients } from '../schemas/resolvers/recipe/saveRecipe'
import { useTestDb } from '../test-utils/pg'
import { newPublicId } from '../test-utils/ids'
import type { SqlClient } from './sql'

const sql = useTestDb()

const spySql = (inner: SqlClient) => {
  const queries: string[] = []
  const wrap = (client: SqlClient): SqlClient => ({
    query: (text, params) => {
      queries.push(text)
      return client.query(text, params)
    },
    exec: (text) => client.exec(text),
    transaction: (work) => client.transaction((tx) => work(wrap(tx)))
  })
  return { client: wrap(inner), queries }
}

const seedUser = async (email = 'perf@example.com') => {
  const [row] = await sql().query(
    `insert into users (first_name, last_name, email, password_hash)
     values ('Perf', 'Test', $1, 'hash') returning public_id`,
    [email]
  )
  return String(row?.['public_id'])
}

describe('query efficiency and N+1 elimination', () => {
  it('UserApi.countUserSavedRecipes runs a single COUNT query without loading recipes', async () => {
    const userId = await seedUser('count@example.com')
    const categoryApi = new CategoryApi(sql())
    const ingredientApi = new IngredientApi(sql())
    const recipeApi = new RecipeApi(sql())
    const userApi = new UserApi(sql())

    const cat = await categoryApi.findOrCreateCategory({
      categoryName: 'Produce'
    })
    const ing = await ingredientApi.createIngredient({
      name: 'Carrot',
      quantity: 2,
      measure: 'unit',
      category: cat._id
    })
    const r1 = await recipeApi.createRecipe({
      name: 'Soup',
      portions: 2,
      picture_url: 'https://example.com/1.jpg',
      ingredients: [ing]
    })
    const r2 = await recipeApi.createRecipe({
      name: 'Stew',
      portions: 4,
      picture_url: 'https://example.com/2.jpg',
      ingredients: [ing]
    })
    await userApi.addRecipeToUser({ userId, recipeId: r1._id })
    await userApi.addRecipeToUser({ userId, recipeId: r2._id })

    const spy = spySql(sql())
    const spiedUserApi = new UserApi(spy.client)
    expect(await spiedUserApi.countUserSavedRecipes({ id: userId })).toBe(2)
    expect(spy.queries).toHaveLength(1)
    expect(spy.queries[0]?.toLowerCase()).toContain('count(')
    expect(spy.queries[0]?.toLowerCase()).not.toContain('recipe_ingredients')

    expect(
      await spiedUserApi.countUserSavedRecipes({ id: newPublicId() })
    ).toBeNull()
  })

  it('RecipeApi.createRecipe batches recipe_ingredients into a single INSERT', async () => {
    const categoryApi = new CategoryApi(sql())
    const ingredientApi = new IngredientApi(sql())
    const cat = await categoryApi.findOrCreateCategory({
      categoryName: 'Pantry'
    })
    const lines = await Promise.all(
      ['Flour', 'Sugar', 'Salt', 'Butter', 'Milk'].map((name, i) =>
        ingredientApi.createIngredient({
          name,
          quantity: i + 1,
          measure: 'g',
          category: cat._id
        })
      )
    )

    const spy = spySql(sql())
    const recipeApi = new RecipeApi(spy.client)
    const created = await recipeApi.createRecipe({
      name: 'Pancakes',
      portions: 4,
      picture_url: 'https://example.com/pancakes.jpg',
      ingredients: lines
    })

    const ingredientInserts = spy.queries.filter((q) =>
      q.toLowerCase().includes('insert into recipe_ingredients')
    )
    expect(ingredientInserts).toHaveLength(1)
    expect(created.ingredients.map((i) => i.name)).toEqual([
      'Flour',
      'Sugar',
      'Salt',
      'Butter',
      'Milk'
    ])
    expect(created.ingredients.map((i) => i.quantity)).toEqual([1, 2, 3, 4, 5])
  })

  it('InventoryApi.addItems batches inserts into a single INSERT preserving order', async () => {
    const userId = await seedUser('inv-batch@example.com')
    const spy = spySql(sql())
    const inventoryApi = new InventoryApi(spy.client)

    const items = ['Milk', 'Eggs', 'Bread', 'Cheese', 'Apples'].map(
      (name, idx) => ({ name, quantity: idx + 1 })
    )
    const added = await inventoryApi.addItems({ userId, items })

    const inserts = spy.queries.filter((q) =>
      q.toLowerCase().includes('insert into inventory_items')
    )
    expect(inserts).toHaveLength(1)
    expect(added.map((i) => i.name)).toEqual([
      'Milk',
      'Eggs',
      'Bread',
      'Cheese',
      'Apples'
    ])
    expect(added.map((i) => i.quantity)).toEqual([1, 2, 3, 4, 5])
  })

  it('createSaveIngredients deduplicates category lookups across ingredients', async () => {
    const findOrCreateCategory = jest.fn(
      async ({ categoryName }: { categoryName: string }) => ({
        _id: `cat-${categoryName}`,
        name: categoryName
      })
    )
    const createIngredient = jest.fn(
      async ({
        name,
        quantity,
        measure,
        category
      }: {
        name: string
        quantity: number
        measure: string
        category: string
      }) => ({
        _id: `ing-${name}`,
        name,
        quantity,
        measure,
        category: { _id: category, name: category },
        ingredientId: null
      })
    )

    const saved = await createSaveIngredients({
      categoryApi: { findOrCreateCategory },
      ingredientApi: { createIngredient },
      ingredients: [
        {
          name: 'Onion',
          quantity: 1,
          measure: 'unit',
          category: 'Produce',
          ingredientId: 'onion'
        },
        {
          name: 'Garlic',
          quantity: 2,
          measure: 'unit',
          category: 'Produce',
          ingredientId: 'garlic'
        },
        {
          name: 'Salt',
          quantity: 1,
          measure: 'tsp',
          category: 'Pantry',
          ingredientId: 'salt'
        },
        {
          name: 'Carrot',
          quantity: 3,
          measure: 'unit',
          category: 'Produce',
          ingredientId: 'carrot'
        }
      ]
    })

    expect(saved).toHaveLength(4)
    expect(findOrCreateCategory).toHaveBeenCalledTimes(2)
    expect(createIngredient).toHaveBeenCalledTimes(4)
  })
})

describe('unbounded SELECT safety caps', () => {
  it('applies LIMIT caps to list queries across datasources', async () => {
    const userId = await seedUser('limits@example.com')
    const spy = spySql(sql())

    await new UserApi(spy.client).getUserSavedRecipes({ id: userId })
    await new InventoryApi(spy.client).listItems({ userId })
    await new HouseholdApi(spy.client).listItems(userId)
    await new MealPlanApi(spy.client).getEntries({
      userId,
      from: '2026-01-01',
      to: '2026-12-31'
    })
    await new CategoryApi(spy.client).getAllCategories()

    expect(MAX_SAVED_RECIPES_LIST).toBeGreaterThan(0)
    expect(MAX_INVENTORY_LIST).toBeGreaterThan(0)
    expect(MAX_HOUSEHOLD_ITEMS_LIST).toBeGreaterThan(0)
    expect(MAX_MEAL_PLAN_ENTRIES).toBeGreaterThan(0)
    expect(MAX_CATEGORIES_LIST).toBeGreaterThan(0)

    const listSelects = spy.queries.filter(
      (q) =>
        q.toLowerCase().includes('from inventory_items') ||
        q.toLowerCase().includes('from household_items') ||
        q.toLowerCase().includes('from meal_plan_entries') ||
        q.toLowerCase().includes('from categories') ||
        q.toLowerCase().includes('from recipes r')
    )
    expect(listSelects.length).toBeGreaterThanOrEqual(5)
    for (const q of listSelects) {
      expect(q.toLowerCase()).toMatch(/\blimit\b/)
    }
  })
})

describe('Postgres pool timeout configuration', () => {
  it('provides safe default timeouts and pool limits', () => {
    const cfg = poolConfigOf({ DATABASE_URL: 'postgres://localhost/ingre' })
    expect(cfg.connectionString).toBe('postgres://localhost/ingre')
    expect(cfg.statement_timeout).toBe(15_000)
    expect(cfg.query_timeout).toBe(15_000)
    expect(cfg.connectionTimeoutMillis).toBe(10_000)
    expect(cfg.idleTimeoutMillis).toBe(30_000)
    expect(cfg.max).toBe(10)
  })

  it('allows overriding statement timeout and pool size via env vars', () => {
    const cfg = poolConfigOf({
      DATABASE_URL: 'postgres://localhost/ingre',
      PG_STATEMENT_TIMEOUT_MS: '8000',
      PG_POOL_MAX: '20'
    })
    expect(cfg.statement_timeout).toBe(8_000)
    expect(cfg.query_timeout).toBe(8_000)
    expect(cfg.max).toBe(20)
  })

  it('falls back to defaults on invalid env var values', () => {
    const cfg = poolConfigOf({
      DATABASE_URL: 'postgres://localhost/ingre',
      PG_STATEMENT_TIMEOUT_MS: 'not-a-number',
      PG_POOL_MAX: '-5'
    })
    expect(cfg.statement_timeout).toBe(15_000)
    expect(cfg.max).toBe(10)
  })
})
