/*
 * D.17: deletes the signed-in user's account and everything that belongs to it. Every table
 * that references users cascades (or sets added_by to null), so deleting the users row removes
 * the saved recipes, tickets, preferences, inventory, meal plan, import jobs, uploads, passkeys
 * and household membership in the same transaction. A household left with no members is removed
 * with its shared list, as leaving it would. Afterwards, when Firebase Admin is configured, the
 * Firebase Auth user is deleted too.
 */
import { db } from '../../../postgres/db'
import type { SqlClient } from '../../../postgres/sql'
import { requireUser } from '../../../utils/requireUser'
import type { MyContext } from '../../types'
import {
  firebaseUserDeleter,
  type DeleteFirebaseUser
} from '../../../utils/firebaseDelete'

export type { DeleteFirebaseUser }

interface Deleted {
  readonly found: boolean
  readonly firebaseUid: string | null
}

const deleteRows = (sql: SqlClient, publicId: string): Promise<Deleted> =>
  sql.transaction(async (tx) => {
    const [user] = await tx.query(
      'select id, firebase_uid from users where public_id = $1 for update',
      [publicId]
    )
    if (user === undefined) return { found: false, firebaseUid: null }
    const memberships = await tx.query(
      'select household_id from household_members where user_id = $1',
      [user['id']]
    )
    await tx.query('delete from users where id = $1', [user['id']])
    for (const { household_id } of memberships)
      await tx.query(
        `delete from households h where h.id = $1
         and not exists (select 1 from household_members m where m.household_id = h.id)`,
        [household_id]
      )
    const uid = user['firebase_uid']
    return { found: true, firebaseUid: typeof uid === 'string' ? uid : null }
  })

/** Deletes the account with public id `publicId`; false when there is no such account. */
export const deleteAccountWith = async (
  sql: SqlClient,
  publicId: string,
  deleteFirebaseUser: DeleteFirebaseUser | null
): Promise<boolean> => {
  const { found, firebaseUid } = await deleteRows(sql, publicId)
  if (!found) return false
  if (firebaseUid !== null && deleteFirebaseUser !== null) {
    try {
      await deleteFirebaseUser(firebaseUid)
    } catch (error) {
      // The ingré data is already gone; a leftover Firebase sign-in is reported, not fatal.
      console.warn(
        'Account deleted, but the Firebase Auth user could not be deleted',
        error instanceof Error ? error.message : 'unknown error'
      )
    }
  }
  return true
}

/** D.17: deletes the signed-in user's own account. Takes no id, so nobody can delete another's. */
export const deleteAccount = (
  _: unknown,
  __: unknown,
  ctx: MyContext
): Promise<boolean> =>
  deleteAccountWith(db(), requireUser(ctx.user)._id, firebaseUserDeleter())
