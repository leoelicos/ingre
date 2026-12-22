import { featureFlags } from '../featureFlags/featureFlags'
import type { CustomisationKind } from './types'
// recipe
import { getRecipe } from './resolvers/recipe/getRecipe'
import { searchRecipes } from './resolvers/recipe/searchRecipes'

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
import { importJob, importRecipe } from './resolvers/import/import'
import { login } from './resolvers/session/login'
import { upload, uploadFile } from './resolvers/upload/upload'
import { getMealPlan } from './resolvers/mealPlan/getMealPlan'
import { addMealPlanEntry } from './resolvers/mealPlan/addMealPlanEntry'
import { moveMealPlanEntry } from './resolvers/mealPlan/moveMealPlanEntry'
import { removeMealPlanEntry } from './resolvers/mealPlan/removeMealPlanEntry'
import {
  addHouseholdItem,
  createHousehold,
  getHousehold,
  getHouseholdItems,
  joinHousehold,
  leaveHousehold,
  removeHouseholdItem,
  setHouseholdItemChecked
} from './resolvers/household/household'

/** #182: each stored change names the union member it resolves to. */
export const resolveCustomisationType = ({
  kind
}: {
  kind: CustomisationKind
}): CustomisationKind => kind

import {
  passkeyLogin,
  passkeyLoginOptions,
  passkeyRegister,
  passkeyRegistrationOptions
} from './resolvers/passkey/passkey'

export const resolvers = {
  Customisation: { __resolveType: resolveCustomisationType },
  Query: {
    checkEmailAlreadyExists,
    getUser,
    getMealPlan,
    getRecipe,
    searchRecipes,
    getNumSavedRecipes,
    getSavedRecipes,
    inventoryItems,
    featureFlags,
    upload,
    getHousehold,
    getHouseholdItems,
    importJob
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
    login,
    passkeyRegistrationOptions,
    passkeyRegister,
    passkeyLoginOptions,
    passkeyLogin,
    uploadFile,
    addMealPlanEntry,
    moveMealPlanEntry,
    removeMealPlanEntry,
    createHousehold,
    joinHousehold,
    leaveHousehold,
    addHouseholdItem,
    setHouseholdItemChecked,
    removeHouseholdItem,
    importRecipe
  }
}
