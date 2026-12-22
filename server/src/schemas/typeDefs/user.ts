/** B.13: the signed-in user, saved recipes and purchases. */
export const userTypeDefs = `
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

  # B.15: the server feature flags that are on (FEATURE_FLAGS)
  extend type Query {
    featureFlags: [String!]!
  }
`
