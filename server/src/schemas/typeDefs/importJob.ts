/** A.4: one-tap recipe import from a URL, queued as an import job. */
export const importTypeDefs = `
  # A.4 (B.3 queue): a recipe import. importRecipe queues a job and returns at once;
  # importJob is polled until it is DONE (a draft to confirm) or FAILED (a reason).
  enum ImportStatus {
    QUEUED
    RUNNING
    DONE
    FAILED
  }

  type ImportDraftIngredient {
    name: String!
    quantity: Float!
    measure: String!
  }

  type ImportDraft {
    name: String!
    portions: Int!
    "the page it came from"
    sourceUrl: String!
    ingredients: [ImportDraftIngredient!]!
    steps: [String!]!
  }

  type ImportJob {
    _id: ID!
    url: String!
    status: ImportStatus!
    "set once DONE; nothing is saved as a recipe until the user confirms it"
    draft: ImportDraft
    "set once FAILED, in plain language"
    error: String
  }

  # import (A.4)
  type Query {
    importJob(_id: ID!): ImportJob!
  }

  type Mutation {
    "queues an import of a public recipe page; at most 3 in progress per user"
    importRecipe(url: String!): ImportJob!
  }
`
