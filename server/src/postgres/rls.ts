/*
 * B.6 (#353): per-transaction Postgres row-level security context, matching the
 * policies in migrations/0011_rls_policies.sql.
 */
import type { SqlClient } from './sql'

/** Server flag: RLS context is applied by the API only when POSTGRES_RLS=on. */
export const postgresRlsEnabled = (
  env: Readonly<Record<string, string | undefined>> = process.env
): boolean => env['POSTGRES_RLS'] === 'on'

const setLocal = (tx: SqlClient, name: string, value: string) =>
  tx.query('select set_config($1, $2, true)', [name, value])

/**
 * Runs work in a transaction that sees and writes only the rows of the user
 * with this internal users.id. SET LOCAL ends with the transaction, so a pooled
 * connection never carries one user's context to the next request.
 */
export const withUserRls = <T>(
  db: SqlClient,
  userRowId: string | number,
  work: (tx: SqlClient) => Promise<T>
): Promise<T> =>
  db.transaction(async (tx) => {
    await setLocal(tx, 'app.rls_enforce', 'on')
    await setLocal(tx, 'app.rls_bypass', 'off')
    await setLocal(tx, 'app.current_user_id', String(userRowId))
    return work(tx)
  })

/**
 * Runs work in a transaction that sees every row: login and sign-up lookups by
 * email or Firebase uid, payment webhooks, and seeding, which run before or
 * without a signed-in user.
 */
export const withRlsBypass = <T>(
  db: SqlClient,
  work: (tx: SqlClient) => Promise<T>
): Promise<T> =>
  db.transaction(async (tx) => {
    await setLocal(tx, 'app.rls_enforce', 'on')
    await setLocal(tx, 'app.rls_bypass', 'on')
    return work(tx)
  })
