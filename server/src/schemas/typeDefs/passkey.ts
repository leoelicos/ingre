/** B.14: WebAuthn passkeys (behind PASSKEYS=on). Responses are JSON strings. */
export const passkeyTypeDefs = `
  # B.14: WebAuthn passkeys (behind PASSKEYS=on). Responses are JSON strings.
  extend type Mutation {
    "Signed-in user: options for navigator.credentials.create()"
    passkeyRegistrationOptions: String!
    "Signed-in user: store the passkey the browser created"
    passkeyRegister(response: String!): Boolean!
    "Options for navigator.credentials.get()"
    passkeyLoginOptions: String!
    "Sign in with a registered passkey; returns the same kind of token as login"
    passkeyLogin(response: String!): Auth!
  }
`
