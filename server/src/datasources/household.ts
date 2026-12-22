/*
 * A.3 household lists in Postgres: `households` (an invite code), `household_members`
 * (one household per person) and `household_items` (the shared list).
 * Every query reaches a household only through the signed-in user's own membership, so one
 * household can never read or change another's rows. `_id` is a public id.
 */
import { randomInt } from 'node:crypto'
import { z } from 'zod'
import { ConflictError, InputError, NotFoundError } from '../errors'
import type { SqlClient } from '../postgres/sql'
import { SqlStore } from './sqlStore'

/** No 0, 1, I or O: a code is read aloud and typed by hand. */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 8
const CODE_ATTEMPTS = 8
const PUBLIC_ID = /^[0-9a-f]{24}$/
export const MAX_HOUSEHOLD_ITEM_NAME = 200
/** Safety cap on household list items returned in one query. */
export const MAX_HOUSEHOLD_ITEMS_LIST = 500
const MAX_INGREDIENT_ID = 100

export const newInviteCode = (): string =>
  Array.from(
    { length: CODE_LENGTH },
    () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
  ).join('')

export interface Household {
  _id: string
  inviteCode: string
  memberCount: number
}

export interface HouseholdItem {
  _id: string
  name: string
  ingredientId: string | null
  checked: boolean
}

const householdRow = z.object({
  id: z.coerce.number(),
  public_id: z.string(),
  invite_code: z.string(),
  member_count: z.coerce.number()
})

const itemRow = z.object({
  public_id: z.string(),
  name: z.string(),
  ingredient_id: z.string().nullable(),
  checked: z.boolean()
})

const toHousehold = (row: z.infer<typeof householdRow>): Household => ({
  _id: row.public_id,
  inviteCode: row.invite_code,
  memberCount: row.member_count
})

const toItem = (row: unknown): HouseholdItem => {
  const parsed = itemRow.parse(row)
  return {
    _id: parsed.public_id,
    name: parsed.name,
    ingredientId: parsed.ingredient_id,
    checked: parsed.checked
  }
}

const HOUSEHOLD_COLUMNS = `h.id, h.public_id, h.invite_code,
  (select count(*) from household_members c where c.household_id = h.id) as member_count`

const ITEM_COLUMNS = 'i.public_id, i.name, i.ingredient_id, i.checked'

/** The household the user (a public id) belongs to, as a from/where clause on `households h`. */
const OF_USER = `from households h
  join household_members m on m.household_id = h.id
  join users u on u.id = m.user_id
  where u.public_id = $1`

export class HouseholdApi extends SqlStore {
  private readonly householdOf = async (
    sql: SqlClient,
    userId: string
  ): Promise<Household | null> => {
    const [row] = await sql.query(`select ${HOUSEHOLD_COLUMNS} ${OF_USER}`, [
      userId
    ])
    return row === undefined ? null : toHousehold(householdRow.parse(row))
  }

  private readonly requireHousehold = async (
    userId: string
  ): Promise<Household> => {
    const household = await this.householdOf(this.sql, userId)
    if (household === null)
      throw new NotFoundError('You are not in a household yet')
    return household
  }

  /** The caller's household, or null when they are in none. */
  public getHousehold = (userId: string): Promise<Household | null> =>
    this.householdOf(this.sql, userId)

  /** Starts a household with the caller in it; returns the one they are already in. */
  public createHousehold = (userId: string): Promise<Household> =>
    this.sql.transaction(async (tx) => {
      const existing = await this.householdOf(tx, userId)
      if (existing !== null) return existing
      for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt += 1) {
        const [made] = await tx.query(
          `insert into households (invite_code) values ($1)
           on conflict (invite_code) do nothing returning id`,
          [newInviteCode()]
        )
        if (made === undefined) continue
        await tx.query(
          `insert into household_members (household_id, user_id)
           select $1, u.id from users u where u.public_id = $2`,
          [made['id'], userId]
        )
        const created = await this.householdOf(tx, userId)
        if (created === null) throw new Error('household was not created')
        return created
      }
      throw new Error('could not make an invite code')
    })

  /** Joins the household with this invite code (case and spaces ignored). */
  public joinHousehold = (userId: string, code: string): Promise<Household> =>
    this.sql.transaction(async (tx) => {
      const [target] = await tx.query(
        'select id, public_id from households where invite_code = $1',
        [code.trim().toUpperCase()]
      )
      if (target === undefined)
        throw new NotFoundError('No household has that invite code')
      const current = await this.householdOf(tx, userId)
      if (current !== null) {
        if (current._id === target['public_id']) return current
        throw new ConflictError('Leave your household before joining another')
      }
      await tx.query(
        `insert into household_members (household_id, user_id)
         select $1, u.id from users u where u.public_id = $2`,
        [target['id'], userId]
      )
      const joined = await this.householdOf(tx, userId)
      if (joined === null) throw new Error('household was not joined')
      return joined
    })

  /** Leaves; the last member out removes the household and its list. */
  public leaveHousehold = (userId: string): Promise<void> =>
    this.sql.transaction(async (tx) => {
      const [left] = await tx.query(
        `delete from household_members m using users u
         where u.id = m.user_id and u.public_id = $1
         returning m.household_id`,
        [userId]
      )
      if (left === undefined) return
      await tx.query(
        `delete from households h where h.id = $1
         and not exists (select 1 from household_members m where m.household_id = h.id)`,
        [left['household_id']]
      )
    })

  /** The shared list, oldest first; empty for someone in no household. */
  public listItems = async (userId: string): Promise<HouseholdItem[]> =>
    (
      await this.sql.query(
        `select ${ITEM_COLUMNS} from household_items i
         join household_members m on m.household_id = i.household_id
         join users u on u.id = m.user_id
         where u.public_id = $1 order by i.id
         limit $2`,
        [userId, MAX_HOUSEHOLD_ITEMS_LIST]
      )
    ).map(toItem)

  public addItem = async (
    userId: string,
    { name, ingredientId }: { name: string; ingredientId?: string | null }
  ): Promise<HouseholdItem> => {
    const trimmed = name.trim()
    if (trimmed === '') throw new InputError('An item needs a name')
    if (trimmed.length > MAX_HOUSEHOLD_ITEM_NAME)
      throw new InputError(
        `Item name must be at most ${MAX_HOUSEHOLD_ITEM_NAME} characters`
      )
    const trimmedIngredientId = ingredientId?.trim() || null
    if (
      trimmedIngredientId !== null &&
      trimmedIngredientId.length > MAX_INGREDIENT_ID
    )
      throw new InputError('Ingredient id is too long')
    await this.requireHousehold(userId)
    const [row] = await this.sql.query(
      `insert into household_items (household_id, name, ingredient_id, added_by)
       select m.household_id, $2, $3, u.id
       from household_members m join users u on u.id = m.user_id
       where u.public_id = $1
       returning public_id, name, ingredient_id, checked`,
      [userId, trimmed, trimmedIngredientId]
    )
    return toItem(row)
  }

  /** Ticks or unticks an item of the caller's own household; anything else is not found. */
  public setItemChecked = async (
    userId: string,
    itemId: string,
    checked: boolean
  ): Promise<HouseholdItem> => {
    if (!PUBLIC_ID.test(itemId)) throw new NotFoundError('Item does not exist!')
    const [row] = await this.sql.query(
      `update household_items i set checked = $3
       from household_members m, users u
       where i.public_id = $2 and m.household_id = i.household_id
         and u.id = m.user_id and u.public_id = $1
       returning ${ITEM_COLUMNS}`,
      [userId, itemId, checked]
    )
    if (row === undefined) throw new NotFoundError('Item does not exist!')
    return toItem(row)
  }

  public removeItem = async (userId: string, itemId: string): Promise<void> => {
    if (!PUBLIC_ID.test(itemId)) throw new NotFoundError('Item does not exist!')
    const removed = await this.sql.query(
      `delete from household_items i using household_members m, users u
       where i.public_id = $2 and m.household_id = i.household_id
         and u.id = m.user_id and u.public_id = $1
       returning i.id`,
      [userId, itemId]
    )
    if (removed.length === 0) throw new NotFoundError('Item does not exist!')
  }
}
