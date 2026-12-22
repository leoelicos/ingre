import { gql } from '@apollo/client'
import type {
  MealPlanEntry,
  Household,
  HouseholdItem,
  ImportJob,
  Operation,
  Recipe,
  SavedRecipe,
  TierProfile,
  UserProfile
} from './typedefs'

export const CHECK_EMAIL_ALREADY_EXISTS: Operation<
  { checkEmailAlreadyExists: boolean },
  { email: string }
> = gql`
  query CheckEmailAlreadyExists($email: String!) {
    checkEmailAlreadyExists(email: $email)
  }
`

export const GET_USER: Operation<{ getUser: UserProfile }> = gql`
  query GetUser {
    getUser {
      _id
      email
      firstName
      lastName
      numSavedRecipes
      pro
    }
  }
`

// not being used
export const GET_NUM_SAVED_RECIPES: Operation<{
  getNumSavedRecipes: number
}> = gql`
  query getNumSavedRecipes {
    getNumSavedRecipes
  }
`

export const GET_SAVED_RECIPES: Operation<{
  getSavedRecipes: SavedRecipe[]
}> = gql`
  query GetSavedRecipes {
    getSavedRecipes {
      _id
      name
      portions
      ingredients {
        _id
        name
        quantity
        measure
        ingredientId
        category {
          _id
          name
        }
      }
      picture_url
      libraryId
      instructions
      customisations {
        __typename
        ... on AddedIngredient {
          ingredientId
          to
        }
        ... on RemovedIngredient {
          ingredientId
          from
        }
        ... on ChangedIngredient {
          ingredientId
          from
          to
        }
        ... on PortionsChange {
          fromPortions: from
          toPortions: to
        }
      }
    }
  }
`

export const GET_RECIPE: Operation<{ getRecipe: Recipe }, { id: string }> = gql`
  query GetRecipe($id: ID!) {
    getRecipe(_id: $id) {
      _id
      name
      portions
      ingredients {
        _id
        name
        quantity
        measure
        category {
          _id
          name
        }
      }
      picture_url
      libraryId
      instructions
    }
  }
`

/** The tier the signed-in user has bought, if any (#208). */
export const GET_TIER: Operation<{ getUser: TierProfile }> = gql`
  query GetTier {
    getUser {
      _id
      tier
    }
  }
`

/** The signed-in user's meal plan from one day to another, inclusive (A.13). */,
export const GET_MEAL_PLAN: Operation<,
  { getMealPlan: MealPlanEntry[] },
  { from: string; to: string },
> = gql`,
  query MealPlan($from: String!, $to: String!) {,
    getMealPlan(from: $from, to: $to) {,
      _id,
      day,
      libraryId,
/** A.3: the household you are in, or null. Polled. */,
export const GET_HOUSEHOLD: Operation<{ getHousehold: Household | null }> = gql`,
  query GetHousehold {,
    getHousehold {,
      inviteCode,
      memberCount,
    },
  },
`,
/** A.3: the household's shared list. Polled. */,
export const GET_HOUSEHOLD_ITEMS: Operation<{,
  getHouseholdItems: HouseholdItem[],
}> = gql`,
  query GetHouseholdItems {,
    getHouseholdItems {,
      name,
      ingredientId,
      checked,
/** A.4: where an import has got to. */,
export const GET_IMPORT_JOB: Operation<,
  { importJob: ImportJob },
  { id: string },
  query GetImportJob($id: ID!) {,
    importJob(_id: $id) {,
      url,
      status,
      error,
      draft {,
        portions,
        sourceUrl,
        steps,
        ingredients {,
          quantity,
          measure
    }
  }
`
