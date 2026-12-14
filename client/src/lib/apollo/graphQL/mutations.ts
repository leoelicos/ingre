import { gql } from '@apollo/client'
import type {
  Household,
  HouseholdItem,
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

/** A.3: start a household; you are its first member. */
export const CREATE_HOUSEHOLD: Operation<{ createHousehold: Household }> = gql`
  mutation CreateHousehold {
    createHousehold {
      _id
      inviteCode
      memberCount
    }
  }
`

/** A.3: join with an invite code. */
export const JOIN_HOUSEHOLD: Operation<
  { joinHousehold: Household },
  { code: string }
> = gql`
  mutation JoinHousehold($code: String!) {
    joinHousehold(code: $code) {
      _id
      inviteCode
      memberCount
    }
  }
`

export const LEAVE_HOUSEHOLD: Operation<{ leaveHousehold: boolean }> = gql`
  mutation LeaveHousehold {
    leaveHousehold
  }
`

export const ADD_HOUSEHOLD_ITEM: Operation<
  { addHouseholdItem: HouseholdItem },
  { name: string; ingredientId: string | null }
> = gql`
  mutation AddHouseholdItem($name: String!, $ingredientId: String) {
    addHouseholdItem(name: $name, ingredientId: $ingredientId) {
      _id
      name
      ingredientId
      checked
    }
  }
`

export const SET_HOUSEHOLD_ITEM_CHECKED: Operation<
  { setHouseholdItemChecked: HouseholdItem },
  { itemId: string; checked: boolean }
> = gql`
  mutation SetHouseholdItemChecked($itemId: ID!, $checked: Boolean!) {
    setHouseholdItemChecked(itemId: $itemId, checked: $checked) {
      _id
      name
      ingredientId
      checked
    }
  }
`

export const REMOVE_HOUSEHOLD_ITEM: Operation<
  { removeHouseholdItem: boolean },
  { itemId: string }
> = gql`
  mutation RemoveHouseholdItem($itemId: ID!) {
    removeHouseholdItem(itemId: $itemId)
  }
`
