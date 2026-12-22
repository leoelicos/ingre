import { RecipeApi } from './recipe'
import { UserApi } from './user'
import { IngredientApi } from './ingredient'
import { CategoryApi } from './category'
import { StoreApi } from './store'
import { ImportApi } from './importJob'
import { InventoryApi } from './inventory'

export const createDataSources = () => {
  return {
    userApi: new UserApi(),
    recipeApi: new RecipeApi(),
    ingredientApi: new IngredientApi(),
    categoryApi: new CategoryApi(),
    storeApi: new StoreApi(),
    importApi: new ImportApi(),
    inventoryApi: new InventoryApi()
  }
}
