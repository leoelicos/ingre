import { printSchema } from 'graphql'
import { makeExecutableSchema } from '@graphql-tools/schema'
import { baseTypeDefs } from './base'
import { recipeTypeDefs } from './recipe'
import { inventoryTypeDefs } from './inventory'
import { sessionTypeDefs } from './session'
import { userTypeDefs } from './user'
import { passkeyTypeDefs } from './passkey'
import { uploadTypeDefs } from './upload'
import { mealPlanTypeDefs } from './mealPlan'
import { householdTypeDefs } from './household'
import { importTypeDefs } from './importJob'
import { typeDefs } from '../typeDefs'

/* B.13: the GraphQL schema split into modules (base, recipe, inventory, session, user). */

describe('B.13 modular schema', () => {
  it('keeps each area in its own module', () => {
    expect(recipeTypeDefs).toContain('getRecipe')
    expect(sessionTypeDefs).toContain('login')
    expect(userTypeDefs).toContain('getUser')
    expect(baseTypeDefs).toContain('type User')
    expect(inventoryTypeDefs).toContain('inventoryItems')
    expect(recipeTypeDefs).not.toContain('login(')
    expect(userTypeDefs).not.toContain('saveRecipe')
    expect(baseTypeDefs).not.toContain('getRecipe')
  })

  it('joins the modules into the same schema the API serves', () => {
    const joined = makeExecutableSchema({
      typeDefs: [
        baseTypeDefs,
        recipeTypeDefs,
        inventoryTypeDefs,
        sessionTypeDefs,
        userTypeDefs,
        passkeyTypeDefs,
        uploadTypeDefs,
        mealPlanTypeDefs,
        householdTypeDefs,
        importTypeDefs
      ].join('\n')
    })
    const served = makeExecutableSchema({ typeDefs })
    expect(printSchema(joined)).toBe(printSchema(served))
  })

  it('matches the schema on main', () => {
    const served = makeExecutableSchema({ typeDefs })
    const fields = Object.keys(served.getQueryType()?.getFields() ?? {}).sort()
    expect(fields).toEqual([
      'checkEmailAlreadyExists',
      'getHousehold',
      'getHouseholdItems',
      'getMealPlan',
      'getNumSavedRecipes',
      'getRecipe',
      'getSavedRecipes',
      'featureFlags',
      'getUser',
      'importJob',
      'inventoryItems',
      'searchRecipes',
      'upload'
    ])
  })

  it('notes the legacy login as a deprecation candidate without deprecating it', () => {
    expect(sessionTypeDefs).toContain('TRANSITION')
    expect(sessionTypeDefs).not.toContain('@deprecated')
  })
})
