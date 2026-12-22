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
  }

  # B.15: the server feature flags that are on (FEATURE_FLAGS)
  extend type Query {
    featureFlags: [String!]!
  }
`
