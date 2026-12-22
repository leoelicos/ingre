/** A.3: household lists, one shared list found by polling. */
export const householdTypeDefs = `
  # A.3 household lists: a household shares one list, found by polling
  type Household {
    _id: ID!
    "Share this code so someone else can join"
    inviteCode: String!
    memberCount: Int!
  }

  type HouseholdItem {
    _id: ID!
    name: String!
    ingredientId: String
    checked: Boolean!
  }

  type Query {
    getHousehold: Household
    getHouseholdItems: [HouseholdItem!]!
  }

  type Mutation {
    createHousehold: Household!
    joinHousehold(code: String!): Household!
    leaveHousehold: Boolean!
    addHouseholdItem(name: String!, ingredientId: String): HouseholdItem!
    setHouseholdItemChecked(itemId: ID!, checked: Boolean!): HouseholdItem!
    removeHouseholdItem(itemId: ID!): Boolean!
  }
`
