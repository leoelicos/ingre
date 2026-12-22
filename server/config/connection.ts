/*
 * The Postgres pool, from DATABASE_URL (no default: the server never guesses a
 * database). Postgres is the only database; Mongo was retired (docs/POSTGRES_MIGRATION.md).
 */
import { Pool, type PoolConfig } from 'pg'
import { fromPool, type SqlClient } from '../src/postgres/sql'
import { assertMigrated, setDb } from '../src/postgres/db'

type Env = Readonly<Record<string, string | undefined>>

const DEFAULT_STATEMENT_TIMEOUT_MS = 15_000
const DEFAULT_CONNECTION_TIMEOUT_MS = 10_000
const DEFAULT_IDLE_TIMEOUT_MS = 30_000
const DEFAULT_POOL_MAX = 10

const positiveInt = (value: string | undefined, fallback: number): number => {
  if (value === undefined) return fallback
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export const databaseUrlOf = (env: Env): string => {
  const url = env['DATABASE_URL']
  if (!url || !/^postgres(ql)?:\/\//.test(url))
    throw new Error('DATABASE_URL must be set to a postgres:// URL')
  return url
}

/** Builds a bounded pg PoolConfig with statement, query, connection, and idle timeouts. */
export const poolConfigOf = (env: Env = process.env): PoolConfig => {
  const statementTimeout = positiveInt(
    env['PG_STATEMENT_TIMEOUT_MS'],
    DEFAULT_STATEMENT_TIMEOUT_MS
  )
  return {
    connectionString: databaseUrlOf(env),
    statement_timeout: statementTimeout,
    query_timeout: statementTimeout,
    connectionTimeoutMillis: DEFAULT_CONNECTION_TIMEOUT_MS,
    idleTimeoutMillis: DEFAULT_IDLE_TIMEOUT_MS,
    max: positiveInt(env['PG_POOL_MAX'], DEFAULT_POOL_MAX)
  }
}

/** Connects, checks the schema is migrated, and makes it the API's database. */
export const connect = async (env: Env = process.env): Promise<SqlClient> => {
  const pool = new Pool(poolConfigOf(env))
  const db = fromPool(pool)
  await assertMigrated(db)
  setDb(db)
  return db
}
