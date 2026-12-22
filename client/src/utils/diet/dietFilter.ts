/* A diet picked in Explore (A.14): the same diet locks as the profile (#224), added on top of them. */
import type { LibraryIngredient, LibraryRecipe } from '../../types/library'
import type { Personal } from '../profile/personal'
import type { Diet } from '../profile/locks'
import { DIETS, NO_LOCKS, unlockedRecipes } from '../profile/locks'

/** DIETS runs from the loosest to the strictest, so the later one is stricter. */
export const stricterDiet = (a: Diet, b: Diet): Diet =>
  DIETS.indexOf(a) >= DIETS.indexOf(b) ? a : b

/** The profile with a picked diet added; a diet looser than the profile's never loosens it. */
export const withDiet = (personal: Personal, diet: Diet): Personal => {
  const next = stricterDiet(personal.locks.diet, diet)
  return next === personal.locks.diet
    ? personal
    : { ...personal, locks: { ...personal.locks, diet: next } }
}

/** The recipes a diet allows, by the profile's own lock rules. */
export const dietRecipes = (
  recipes: readonly LibraryRecipe[],
  items: readonly LibraryIngredient[],
  diet: Diet
): LibraryRecipe[] => unlockedRecipes(recipes, items, { ...NO_LOCKS, diet })
