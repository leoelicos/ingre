import { GraphQLError } from 'graphql'

/**
 * Typed application errors. Each maps to a GraphQL error with a stable
 * `extensions.code`, so clients can branch on the code rather than the message.
 */
export class AuthenticationError extends GraphQLError {
  constructor(message = 'Not logged in!') {
    super(message, { extensions: { code: 'UNAUTHENTICATED' } })
    this.name = 'AuthenticationError'
  }
}

export class NotFoundError extends GraphQLError {
  constructor(message: string) {
    super(message, { extensions: { code: 'NOT_FOUND' } })
    this.name = 'NotFoundError'
  }
}

/** The input is well-formed GraphQL but not an acceptable value. */
export class InvalidInputError extends GraphQLError {
  constructor(message: string) {
    super(message, { extensions: { code: 'BAD_USER_INPUT' } })
    this.name = 'InvalidInputError'
  }
}

export class ConflictError extends GraphQLError {
  constructor(message: string) {
    super(message, { extensions: { code: 'CONFLICT' } })
    this.name = 'ConflictError'
  }
}
