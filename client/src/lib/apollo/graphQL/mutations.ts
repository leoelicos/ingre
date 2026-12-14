import { gql } from '@apollo/client'
import type {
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

/** A.4: queues the import of a recipe page; the job is polled with GET_IMPORT_JOB. */
export const IMPORT_RECIPE: Operation<
  { importRecipe: ImportJob },
  { url: string }
> = gql`
  mutation ImportRecipe($url: String!) {
    importRecipe(url: $url) {
      _id
      url
      status
      error
      draft {
        name
        portions
        sourceUrl
        steps
        ingredients {
          name
          quantity
          measure
        }
      }
    }
  }
`
