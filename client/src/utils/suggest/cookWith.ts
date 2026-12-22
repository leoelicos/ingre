/*
 * Cook with what you have (A.19): recipes ranked by how many of their ingredients are in the
 * inventory. It reuses the ingredient-first suggestions (#204), which already sort by most
 * selected ingredients used, then fewest missing, then name, so the order is deterministic.
 */
import type { LibraryIngredient, LibraryRecipe } from '../../types/library'
import { catalogue, library } from '../library/recipeLibrary'
import type { Suggestion } from './suggest'
import { PRICES, suggest } from './suggest'

/** How many of the recipe's ingredients are in the inventory. */
export const matchCount = (
  recipe: LibraryRecipe,
  inventory: ReadonlySet<string>
): number =>
  new Set(
    recipe.ingredients
      .map((line) => line.ingredientId)
      .filter((id) => inventory.has(id))
  ).size

/** Recipes that use something in the inventory, best match first. */
export const cookWithWhatYouHave = (
  inventory: ReadonlySet<string>,
  recipes: readonly LibraryRecipe[] = library,
  items: readonly LibraryIngredient[] = catalogue
): Suggestion[] => suggest(inventory, recipes, items, PRICES)
