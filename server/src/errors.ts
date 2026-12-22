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

/** The input is not valid (a bad date, an empty id). */
export class ValidationError extends GraphQLError {
  constructor(message: string) {
    super(message, { extensions: { code: 'BAD_USER_INPUT' } })
    this.name = 'ValidationError'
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

export class InputError extends GraphQLError {
  constructor(message: string) {
    super(message, { extensions: { code: 'BAD_USER_INPUT' } })
    this.name = 'InputError'
  }
}

/** #314: store purchases can't be checked here: credentials for that store aren't set. */
export class StoreNotConfiguredError extends GraphQLError {
  constructor(platform: string) {
    super(`${platform} purchases are not set up on this server`, {
      extensions: { code: 'STORE_NOT_CONFIGURED' }
    })
    this.name = 'StoreNotConfiguredError'
  }
}

/** #314: the store did not confirm the purchase (bad token, signature, product or account). */
export class StoreVerificationError extends GraphQLError {
  constructor(message: string) {
    super(message, { extensions: { code: 'STORE_VERIFICATION_FAILED' } })
    this.name = 'StoreVerificationError'
  }
}
