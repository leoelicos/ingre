/** B.13: inventory, what a user has at home (B.12, added on main after the split). */
export const inventoryTypeDefs = `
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
`
