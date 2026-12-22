/** A.13: the weekly meal planning calendar. */
export const mealPlanTypeDefs = `
  # A.13: the meal planning calendar; days are "YYYY-MM-DD"
  type MealPlanEntry {
    _id: ID!
    day: String!
    libraryId: String!
  }

  type Query {
    getMealPlan(from: String!, to: String!): [MealPlanEntry!]!
  }

  type Mutation {
    addMealPlanEntry(day: String!, libraryId: String!): MealPlanEntry!
    moveMealPlanEntry(_id: ID!, day: String!): MealPlanEntry!
    removeMealPlanEntry(_id: ID!): Boolean!
  }
`
