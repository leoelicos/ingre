import type { TypedDocumentNode } from '@apollo/client'
import type { RecipeInput } from '../../../types/payloads'

/** Mirrors the server SDL. Every field is non-null unless the SDL says otherwise. */
export type User = {
  _id: string
  firstName: string
  lastName: string
  email: string
  pro: boolean
  savedRecipes: Recipe[]
  numSavedRecipes: number
}

export type UserInput = {
  firstName: string
  lastName: string
  email: string
  password: string
}

export type Recipe = {
  _id: string
  name: string
  portions: number
  ingredients: Ingredient[]
  picture_url: string
  /** null for recipes that did not come from the local library */
  libraryId: string | null
  /** null when the recipe has no instructions URL */
  instructions: string | null
}

/** A saved recipe as GET_SAVED_RECIPES and SAVE_RECIPE select it (#182). */
export type SavedRecipe = Omit<Recipe, 'ingredients'> & {
  ingredients: SavedIngredient[]
  customisations: Customisation[]
}

export type Ingredient = {
  _id: string
  name: string
  quantity: number
  measure: string
  category: Category
}

/** null for ingredients saved before catalogue ids (#182). */
export type SavedIngredient = Ingredient & { ingredientId: string | null }

/** One customisation of a saved recipe (#182); PortionsChange is aliased in the selection. */
export type Customisation =
  | { __typename: 'AddedIngredient'; ingredientId: string; to: number }
  | { __typename: 'RemovedIngredient'; ingredientId: string; from: number }
  | {
      __typename: 'ChangedIngredient'
      ingredientId: string
      from: number
      to: number
    }
  | { __typename: 'PortionsChange'; fromPortions: number; toPortions: number }

export type Category = {
  _id: string
  name: string
}

/** #208: the tier a user has bought; mirrors the server's Tier enum. */
export type Tier = 'EXPLORER' | 'MANAGER' | 'LEADER'

export type TierProfile = {
  _id: string
  tier: Tier | null
}

/** One recipe on one day of the meal plan (A.13); `day` is "YYYY-MM-DD". */
export type MealPlanEntry = { _id: string; day: string; libraryId: string }

/** The user fields selected by GET_USER and LOGIN. */
export type UserProfile = Omit<User, 'savedRecipes'>

/** Typed document helper: binds result and variable shapes to an operation. */
export type Operation<
  TData,
  TVariables extends Record<string, unknown> = Record<string, never>
> = TypedDocumentNode<TData, TVariables>

export type RecipeVariables = { input: RecipeInput }

/** A.3: a household and its shared list. */,
export type Household = {,
  __typename: 'Household',
  _id: string,
  inviteCode: string,
  memberCount: number,
},
export type HouseholdItem = {,
  __typename: 'HouseholdItem',
  _id: string,
  name: string,
  ingredientId: string | null,
  checked: boolean,
/** A.4: a recipe import job and the draft it leaves; mirrors the server SDL. */,
export type ImportStatus = 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED',
export type ImportDraft = {,
  portions: number,
  sourceUrl: string,
  ingredients: { name: string; quantity: number; measure: string }[],
  steps: string[],
export type ImportJob = {,
  url: string,
  status: ImportStatus,
  draft: ImportDraft | null,
  error: string | null
}
