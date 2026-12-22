/**
 * B.17: the server's configuration, all from environment variables (no secrets in code).
 * SERVER_ENV_VARS lists every variable the server reads; server/.env.EXAMPLE documents
 * them. assertConfig runs at startup (server.ts) and refuses to start on a bad value.
 */
import { databaseUrlOf } from '../../config/connection'

type Env = Readonly<Record<string, string | undefined>>

export interface EnvVar {
  name: string
  required: boolean
  secret: boolean
}

export const SERVER_ENV_VARS: readonly EnvVar[] = [
  { name: 'DATABASE_URL', required: true, secret: true },
  { name: 'JWT_SECRET', required: false, secret: true },
  { name: 'HEROKU_JWT_SECRET', required: false, secret: true },
  { name: 'PORT', required: false, secret: false },
  { name: 'FIREBASE_SERVICE_ACCOUNT_JSON', required: false, secret: true }
]

/** Every configuration problem found; empty when the configuration is usable. */
export const configProblems = (env: Env = process.env): string[] => {
  const problems: string[] = []
  try {
    databaseUrlOf(env)
  } catch (error) {
    problems.push(error instanceof Error ? error.message : String(error))
  }
  const port = env['PORT']
  if (port !== undefined && port !== '') {
    const n = Number(port)
    if (!/^\d+$/.test(port) || n < 1 || n > 65535)
      problems.push('PORT must be a whole number from 1 to 65535')
  }
  return problems
}

/** Throws one error naming every problem, so startup stops before listening. */
export const assertConfig = (env: Env = process.env): void => {
  const problems = configProblems(env)
  if (problems.length > 0)
    throw new Error('Configuration problem: ' + problems.join('; '))
}
