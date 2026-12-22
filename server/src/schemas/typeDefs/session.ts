/** B.13: sign-in. */
export const sessionTypeDefs = `
  # session
  # TRANSITION (Firebase Auth): the legacy email/password login, still used by the
  # native apps and preview builds without Firebase. A deprecation candidate once every
  # client signs in with Firebase; not deprecated yet (open question in the B.13 PR).
  type Mutation {
    login(email: String!, password: String!): Auth!
  }
`
