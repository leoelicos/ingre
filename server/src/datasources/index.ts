import { RecipeApi } from './recipe'
import { UserApi } from './user'
import { IngredientApi } from './ingredient'
import { CategoryApi } from './category'
import { StoreApi } from './store'
import { MealPlanApi } from './mealPlan'
import { HouseholdApi } from './household'
import { ImportApi } from './importJob'
import { InventoryApi } from './inventory'

export const createDataSources = () => {
  return {
    userApi: new UserApi(),
    recipeApi: new RecipeApi(),
    ingredientApi: new IngredientApi(),
    categoryApi: new CategoryApi(),
    storeApi: new StoreApi(),
    mealPlanApi: new MealPlanApi(),
    householdApi: new HouseholdApi(),
    importApi: new ImportApi(),
    inventoryApi: new InventoryApi()
  }
}
