import type { CustomisationKind } from './types'
// recipe
import { getRecipe } from './resolvers/recipe/getRecipe'

// user
import { getUser } from './resolvers/user/getUser'
import { checkEmailAlreadyExists } from './resolvers/user/checkEmailAlreadyExists'
import { getNumSavedRecipes } from './resolvers/user/getNumSavedRecipes'
import { getSavedRecipes } from './resolvers/recipe/getSavedRecipes'

import { addUser } from './resolvers/user/addUser'
import { makeUserPro } from './resolvers/user/makeUserPro'
import { submitStorePurchase } from './resolvers/user/submitStorePurchase'
import { saveRecipe } from './resolvers/recipe/saveRecipe'
import { removeRecipe } from './resolvers/recipe/removeRecipe'
import {
  addInventoryItems,
  inventoryItems,
  removeInventoryItem,
  updateInventoryItem
} from './resolvers/inventory/inventory'
import { login } from './resolvers/session/login'
import { getMealPlan } from './resolvers/mealPlan/getMealPlan'
import { addMealPlanEntry } from './resolvers/mealPlan/addMealPlanEntry'
import { moveMealPlanEntry } from './resolvers/mealPlan/moveMealPlanEntry'
import { removeMealPlanEntry } from './resolvers/mealPlan/removeMealPlanEntry'

/** #182: each stored change names the union member it resolves to. */
export const resolveCustomisationType = ({
  kind
}: {
  kind: CustomisationKind
}): CustomisationKind => kind

export const resolvers = {
  Customisation: { __resolveType: resolveCustomisationType },
  Query: {
    checkEmailAlreadyExists,
    getUser,
    getMealPlan,
    getRecipe,
    getNumSavedRecipes,
    getSavedRecipes,
    inventoryItems
  },
  Mutation: {
    addUser,
    makeUserPro,
    submitStorePurchase,
    saveRecipe,
    removeRecipe,
    addInventoryItems,
    updateInventoryItem,
    removeInventoryItem,
    addMealPlanEntry,
    moveMealPlanEntry,
    removeMealPlanEntry,
    login
  }
}
