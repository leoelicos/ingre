import { gql } from 'graphql-tag'
import { baseTypeDefs } from './typeDefs/base'
import { recipeTypeDefs } from './typeDefs/recipe'
import { inventoryTypeDefs } from './typeDefs/inventory'
import { sessionTypeDefs } from './typeDefs/session'
import { userTypeDefs } from './typeDefs/user'
import { passkeyTypeDefs } from './typeDefs/passkey'
import { uploadTypeDefs } from './typeDefs/upload'
import { mealPlanTypeDefs } from './typeDefs/mealPlan'
import { householdTypeDefs } from './typeDefs/household'
import { importTypeDefs } from './typeDefs/importJob'

/**
 * B.13: the schema is split into modules under ./typeDefs (base, recipe, inventory,
 * session, user, passkey), one per area, so new areas can be added as their own module.
 */
export const typeDefs = gql(
  [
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
)

export const schema = typeDefs
