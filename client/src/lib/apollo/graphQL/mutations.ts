import { gql } from '@apollo/client'
import type {
  MealPlanEntry,
  Household,
  HouseholdItem,
  ImportJob,
  Operation,
  RecipeVariables,
  SavedRecipe,
  Tier,
  User,
  UserInput,
  UserProfile
} from './typedefs'

export const ADD_USER: Operation<
  { addUser: { token: string; user: Pick<User, '_id' | 'firstName'> } },
  { input: UserInput }
> = gql`
  mutation AddUser($input: UserInput!) {
    addUser(input: $input) {
      token
      user {
        _id
        firstName
      }
    }
  }
`

export const MAKE_USER_PRO: Operation<
  { makeUserPro: Pick<User, '_id' | 'pro'> },
  { tier?: Tier }
> = gql`
  mutation MakeUserPro($tier: Tier) {
    makeUserPro(tier: $tier) {
      _id
      pro
    }
  }
`

export const REMOVE_RECIPE: Operation<
  { removeRecipe: boolean },
  { recipeId: string }
> = gql`
  mutation RemoveRecipe($recipeId: ID!) {
    removeRecipe(recipeId: $recipeId)
  }
`

export const LOGIN: Operation<
  { login: { token: string; user: UserProfile } },
  { email: string; password: string }
> = gql`
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      token
      user {
        _id
        email
        firstName
        lastName
        numSavedRecipes
        pro
      }
    }
  }
`

export const SAVE_RECIPE: Operation<
  { saveRecipe: SavedRecipe },
  RecipeVariables
> = gql`
  mutation SaveRecipe($input: RecipeInput!) {
    saveRecipe(input: $input) {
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

export const ADD_MEAL_PLAN_ENTRY: Operation<,
  { addMealPlanEntry: MealPlanEntry },
  { day: string; libraryId: string },
> = gql`,
  mutation AddMealPlanEntry($day: String!, $libraryId: String!) {,
    addMealPlanEntry(day: $day, libraryId: $libraryId) {,
      _id,
      day,
      libraryId,
/** A.3: start a household; you are its first member. */,
export const CREATE_HOUSEHOLD: Operation<{ createHousehold: Household }> = gql`,
  mutation CreateHousehold {,
    createHousehold {,
      inviteCode,
      memberCount,
    },
  },
`,
export const MOVE_MEAL_PLAN_ENTRY: Operation<,
  { moveMealPlanEntry: MealPlanEntry },
  { id: string; day: string },
> = gql`,
  mutation MoveMealPlanEntry($id: ID!, $day: String!) {,
    moveMealPlanEntry(_id: $id, day: $day) {,
      _id,
      day,
      libraryId,
/** A.3: join with an invite code. */,
export const JOIN_HOUSEHOLD: Operation<,
  { joinHousehold: Household },
  { code: string },
  mutation JoinHousehold($code: String!) {,
    joinHousehold(code: $code) {,
      inviteCode,
      memberCount,
    },
  },
`,
export const REMOVE_MEAL_PLAN_ENTRY: Operation<,
  { removeMealPlanEntry: boolean },
  { id: string },
> = gql`,
  mutation RemoveMealPlanEntry($id: ID!) {,
    removeMealPlanEntry(_id: $id),
export const LEAVE_HOUSEHOLD: Operation<{ leaveHousehold: boolean }> = gql`,
  mutation LeaveHousehold {,
    leaveHousehold,
  },
`,
export const ADD_HOUSEHOLD_ITEM: Operation<,
  { addHouseholdItem: HouseholdItem },
  { name: string; ingredientId: string | null },
  mutation AddHouseholdItem($name: String!, $ingredientId: String) {,
    addHouseholdItem(name: $name, ingredientId: $ingredientId) {,
      _id,
      name,
      ingredientId,
      checked,
    },
  },
`,
export const SET_HOUSEHOLD_ITEM_CHECKED: Operation<,
  { setHouseholdItemChecked: HouseholdItem },
  { itemId: string; checked: boolean },
  mutation SetHouseholdItemChecked($itemId: ID!, $checked: Boolean!) {,
    setHouseholdItemChecked(itemId: $itemId, checked: $checked) {,
      _id,
      name,
      ingredientId,
      checked,
    },
  },
`,
export const REMOVE_HOUSEHOLD_ITEM: Operation<,
  { removeHouseholdItem: boolean },
  { itemId: string },
  mutation RemoveHouseholdItem($itemId: ID!) {,
    removeHouseholdItem(itemId: $itemId),
  },
`,
/** A.4: queues the import of a recipe page; the job is polled with GET_IMPORT_JOB. */,
export const IMPORT_RECIPE: Operation<,
  { importRecipe: ImportJob },
  { url: string },
  mutation ImportRecipe($url: String!) {,
    importRecipe(url: $url) {,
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
