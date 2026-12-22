/** B.13: shared types (tiers, users, auth, store subscriptions). */
export const baseTypeDefs = `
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

  type Auth {
    token: String!
    user: User!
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
`
