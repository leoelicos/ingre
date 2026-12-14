import { gql } from 'graphql-tag'

export const typeDefs = gql`
  # #208: Explorer, Manager and Leader are opt-in; everything stays available
  enum Tier {
    EXPLORER
    MANAGER
    LEADER
  }

  type User {
    _id: ID!
    firstName: String!
    lastName: String!
    email: String!
    pro: Boolean!
    tier: Tier
    "true while the subscription is active or trialing"
    active: Boolean!
    "subscription status (active, incomplete, past_due, canceled...), null before one"
    subscriptionStatus: String
    "#314: the store behind the subscription when it was bought in a native app"
    storePlatform: StorePlatform
    savedRecipes: [Recipe!]!
    numSavedRecipes: Int!
  }

  input UserInput {
    firstName: String!
    lastName: String!
    email: String!
    password: String!
  }

  type Recipe {
    _id: ID!
    name: String!
    portions: Int!
    ingredients: [Ingredient!]!
    picture_url: String!
    libraryId: String
    instructions: String
    customisations: [Customisation!]!
  }

  # #182: one type per kind of change, so no field is ever empty
  type AddedIngredient {
    ingredientId: String!
    to: Float!
  }

  type RemovedIngredient {
    ingredientId: String!
    from: Float!
  }

  type ChangedIngredient {
    ingredientId: String!
    from: Float!
    to: Float!
  }

  type PortionsChange {
    from: Int!
    to: Int!
  }

  union Customisation =
    | AddedIngredient
    | RemovedIngredient
    | ChangedIngredient
    | PortionsChange

  input AddedIngredientInput {
    ingredientId: String!
    to: Float!
  }

  input RemovedIngredientInput {
    ingredientId: String!
    from: Float!
  }

  input ChangedIngredientInput {
    ingredientId: String!
    from: Float!
    to: Float!
  }

  input PortionsChangeInput {
    from: Int!
    to: Int!
  }

  input CustomisationsInput {
    added: [AddedIngredientInput!]!
    removed: [RemovedIngredientInput!]!
    changed: [ChangedIngredientInput!]!
    portions: PortionsChangeInput
  }

  input RecipeInput {
    name: String!
    portions: Int!
    ingredients: [IngredientInput!]!
    picture_url: String!
    libraryId: String
    instructions: String
    customisations: CustomisationsInput!
  }
  type Ingredient {
    _id: ID!
    name: String!
    quantity: Float!
    measure: String!
    category: Category!
    "catalogue id (#182); missing on recipes saved before it"
    ingredientId: String
  }

  input IngredientInput {
    name: String!
    quantity: Float!
    measure: String!
    category: String!
    ingredientId: String!
  }

  type Category {
    _id: ID!
    name: String!
  }

  type Auth {
    token: String!
    user: User!
  }

  # recipe
  type Query {
    getRecipe(_id: ID!): Recipe!
  }

  type Mutation {
    saveRecipe(input: RecipeInput!): Recipe!
    removeRecipe(recipeId: ID!): Boolean!
  }

  # B.12: what a user has at home. quantity is above 0; unit and location are free
  # text; expiresAt is a calendar day (YYYY-MM-DD).
  type InventoryItem {
    _id: ID!
    name: String!
    "catalogue id; null for free text"
    ingredientId: String
    quantity: Float!
    unit: String
    expiresAt: String
    location: String
  }

  input InventoryItemInput {
    name: String!
    ingredientId: String
    quantity: Float!
    unit: String
    "YYYY-MM-DD"
    expiresAt: String
    location: String
  }

  # inventory (B.12)
  type Query {
    inventoryItems: [InventoryItem!]!
  }

  type Mutation {
    "adds up to 100 items, all or none"
    addInventoryItems(items: [InventoryItemInput!]!): [InventoryItem!]!
    "replaces the item's fields with the input"
    updateInventoryItem(_id: ID!, input: InventoryItemInput!): InventoryItem!
    removeInventoryItem(_id: ID!): Boolean!
  }

  # #314: where a native app's subscription was bought
  enum StorePlatform {
    APPLE
    GOOGLE
  }

  # #314: a verified App Store or Google Play subscription
  type StoreSubscription {
    platform: StorePlatform!
    productId: String!
    tier: Tier
    status: String!
    active: Boolean!
    "ISO 8601; when the current period ends"
    expiresAt: String
  }

  # session
  type Mutation {
    login(email: String!, password: String!): Auth!
  }

  # user
  type Query {
    getUser: User!
    getSavedRecipes: [Recipe!]!
    getNumSavedRecipes: Int!
    checkEmailAlreadyExists(email: String!): Boolean!
  }

  type Mutation {
    addUser(input: UserInput!): Auth!
    makeUserPro(tier: Tier): User!
    "#314: a native app's purchase, verified with the store. purchaseToken is Google's purchase token or Apple's signed transaction (JWS)"
    submitStorePurchase(
      platform: StorePlatform!
      productId: String!
      purchaseToken: String!
    ): StoreSubscription!
  }
`

export const schema = typeDefs
