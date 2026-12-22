export type Maybe<T> = T | null
export type InputMaybe<T> = Maybe<T>
/** All built-in and custom scalars, mapped to their actual values */
export type Scalars = {
  ID: { input: string; output: string }
  String: { input: string; output: string }
  Boolean: { input: boolean; output: boolean }
  Int: { input: number; output: number }
  Float: { input: number; output: number }
}

export type AddedIngredient = {
  ingredientId: Scalars['String']['output']
  to: Scalars['Float']['output']
}

export type AddedIngredientInput = {
  ingredientId: Scalars['String']['input']
  to: Scalars['Float']['input']
}

export type Auth = {
  token: Scalars['String']['output']
  user: User
}

export type Category = {
  _id: Scalars['ID']['output']
  name: Scalars['String']['output']
}

export type ChangedIngredient = {
  from: Scalars['Float']['output']
  ingredientId: Scalars['String']['output']
  to: Scalars['Float']['output']
}

export type ChangedIngredientInput = {
  from: Scalars['Float']['input']
  ingredientId: Scalars['String']['input']
  to: Scalars['Float']['input']
}

export type Customisation =
  | AddedIngredient
  | ChangedIngredient
  | PortionsChange
  | RemovedIngredient

export type CustomisationsInput = {
  added: Array<AddedIngredientInput>
  changed: Array<ChangedIngredientInput>
  portions?: InputMaybe<PortionsChangeInput>
  removed: Array<RemovedIngredientInput>
}

export type ImportDraft = {
  ingredients: Array<ImportDraftIngredient>
  name: Scalars['String']['output']
  portions: Scalars['Int']['output']
  /** the page it came from */
  sourceUrl: Scalars['String']['output']
  steps: Array<Scalars['String']['output']>
}

export type ImportDraftIngredient = {
  measure: Scalars['String']['output']
  name: Scalars['String']['output']
  quantity: Scalars['Float']['output']
}

export type ImportJob = {
  _id: Scalars['ID']['output']
  /** set once DONE; nothing is saved as a recipe until the user confirms it */
  draft?: Maybe<ImportDraft>
  /** set once FAILED, in plain language */
  error?: Maybe<Scalars['String']['output']>
  status: ImportStatus
  url: Scalars['String']['output']
}

export type ImportStatus = 'DONE' | 'FAILED' | 'QUEUED' | 'RUNNING'

export type Ingredient = {
  _id: Scalars['ID']['output']
  category: Category
  /** catalogue id (#182); missing on recipes saved before it */
  ingredientId?: Maybe<Scalars['String']['output']>
  measure: Scalars['String']['output']
  name: Scalars['String']['output']
  quantity: Scalars['Float']['output']
}

export type IngredientInput = {
  category: Scalars['String']['input']
  ingredientId: Scalars['String']['input']
  measure: Scalars['String']['input']
  name: Scalars['String']['input']
  quantity: Scalars['Float']['input']
}

export type InventoryItem = {
  _id: Scalars['ID']['output']
  expiresAt?: Maybe<Scalars['String']['output']>
  /** catalogue id; null for free text */
  ingredientId?: Maybe<Scalars['String']['output']>
  location?: Maybe<Scalars['String']['output']>
  name: Scalars['String']['output']
  quantity: Scalars['Float']['output']
  unit?: Maybe<Scalars['String']['output']>
}

export type InventoryItemInput = {
  /** YYYY-MM-DD */
  expiresAt?: InputMaybe<Scalars['String']['input']>
  ingredientId?: InputMaybe<Scalars['String']['input']>
  location?: InputMaybe<Scalars['String']['input']>
  name: Scalars['String']['input']
  quantity: Scalars['Float']['input']
  unit?: InputMaybe<Scalars['String']['input']>
}

/** A.13: the meal planning calendar; days are "YYYY-MM-DD" */
export type MealPlanEntry = {
  _id: Scalars['ID']['output']
  day: Scalars['String']['output']
  libraryId: Scalars['String']['output']
}

export type Mutation = {
  /** adds up to 100 items, all or none */
  addInventoryItems: Array<InventoryItem>
  addMealPlanEntry: MealPlanEntry
  addUser: Auth
  /** queues an import of a public recipe page; at most 3 in progress per user */
  importRecipe: ImportJob
  login: Auth
  makeUserPro: User
  moveMealPlanEntry: MealPlanEntry
  removeInventoryItem: Scalars['Boolean']['output']
  removeMealPlanEntry: Scalars['Boolean']['output']
  removeRecipe: Scalars['Boolean']['output']
  saveRecipe: Recipe
  /** #314: a native app's purchase, verified with the store. purchaseToken is Google's purchase token or Apple's signed transaction (JWS) */
  submitStorePurchase: StoreSubscription
  /** replaces the item's fields with the input */
  updateInventoryItem: InventoryItem
}

export type MutationAddInventoryItemsArgs = {
  items: Array<InventoryItemInput>
}

export type MutationAddMealPlanEntryArgs = {
  day: Scalars['String']['input']
  libraryId: Scalars['String']['input']
}

export type MutationMoveMealPlanEntryArgs = {
  _id: Scalars['ID']['input']
  day: Scalars['String']['input']
}

export type MutationRemoveMealPlanEntryArgs = {
  _id: Scalars['ID']['input']
}

export type MutationAddUserArgs = {
  input: UserInput
}

export type MutationImportRecipeArgs = {
  url: Scalars['String']['input']
}

export type MutationLoginArgs = {
  email: Scalars['String']['input']
  password: Scalars['String']['input']
}

export type MutationMakeUserProArgs = {
  tier?: InputMaybe<Tier>
}

export type MutationRemoveInventoryItemArgs = {
  _id: Scalars['ID']['input']
}

export type MutationRemoveRecipeArgs = {
  recipeId: Scalars['ID']['input']
}

export type MutationSaveRecipeArgs = {
  input: RecipeInput
}

export type MutationSubmitStorePurchaseArgs = {
  platform: StorePlatform
  productId: Scalars['String']['input']
  purchaseToken: Scalars['String']['input']
}

export type MutationUpdateInventoryItemArgs = {
  _id: Scalars['ID']['input']
  input: InventoryItemInput
}

export type PortionsChange = {
  from: Scalars['Int']['output']
  to: Scalars['Int']['output']
}

export type PortionsChangeInput = {
  from: Scalars['Int']['input']
  to: Scalars['Int']['input']
}

export type Query = {
  checkEmailAlreadyExists: Scalars['Boolean']['output']
  getMealPlan: Array<MealPlanEntry>
  getNumSavedRecipes: Scalars['Int']['output']
  getRecipe: Recipe
  getSavedRecipes: Array<Recipe>
  getUser: User
  importJob: ImportJob
  inventoryItems: Array<InventoryItem>
  searchRecipes: Array<Recipe>
}

export type QueryCheckEmailAlreadyExistsArgs = {
  email: Scalars['String']['input']
}

export type QueryGetMealPlanArgs = {
  from: Scalars['String']['input']
  to: Scalars['String']['input']
}

export type QueryGetRecipeArgs = {
  _id: Scalars['ID']['input']
}

export type QueryImportJobArgs = {
  _id: Scalars['ID']['input']
}

export type QuerySearchRecipesArgs = {
  limit?: InputMaybe<Scalars['Int']['input']>
  query: Scalars['String']['input']
}

export type Recipe = {
  _id: Scalars['ID']['output']
  customisations: Array<Customisation>
  ingredients: Array<Ingredient>
  instructions?: Maybe<Scalars['String']['output']>
  libraryId?: Maybe<Scalars['String']['output']>
  name: Scalars['String']['output']
  picture_url: Scalars['String']['output']
  portions: Scalars['Int']['output']
}

export type RecipeInput = {
  customisations: CustomisationsInput
  ingredients: Array<IngredientInput>
  instructions?: InputMaybe<Scalars['String']['input']>
  libraryId?: InputMaybe<Scalars['String']['input']>
  name: Scalars['String']['input']
  picture_url: Scalars['String']['input']
  portions: Scalars['Int']['input']
}

export type RemovedIngredient = {
  from: Scalars['Float']['output']
  ingredientId: Scalars['String']['output']
}

export type RemovedIngredientInput = {
  from: Scalars['Float']['input']
  ingredientId: Scalars['String']['input']
}

export type StorePlatform = 'APPLE' | 'GOOGLE'

export type StoreSubscription = {
  active: Scalars['Boolean']['output']
  /** ISO 8601; when the current period ends */
  expiresAt?: Maybe<Scalars['String']['output']>
  platform: StorePlatform
  productId: Scalars['String']['output']
  status: Scalars['String']['output']
  tier?: Maybe<Tier>
}

export type Tier = 'EXPLORER' | 'LEADER' | 'MANAGER'

export type User = {
  _id: Scalars['ID']['output']
  /** true while the subscription is active or trialing */
  active: Scalars['Boolean']['output']
  email: Scalars['String']['output']
  firstName: Scalars['String']['output']
  lastName: Scalars['String']['output']
  numSavedRecipes: Scalars['Int']['output']
  pro: Scalars['Boolean']['output']
  savedRecipes: Array<Recipe>
  /** #314: the store behind the subscription when it was bought in a native app */
  storePlatform?: Maybe<StorePlatform>
  /** subscription status (active, incomplete, past_due, canceled...), null before one */
  subscriptionStatus?: Maybe<Scalars['String']['output']>
  tier?: Maybe<Tier>
}

export type UserInput = {
  email: Scalars['String']['input']
  firstName: Scalars['String']['input']
  lastName: Scalars['String']['input']
  password: Scalars['String']['input']
}
