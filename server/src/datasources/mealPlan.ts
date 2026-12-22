/*
 * The meal planning calendar (A.13): a library recipe on a day, per user. `_id` is the
 * entry's public id; `day` is a calendar day "YYYY-MM-DD" with no time zone.
 */
import { z } from 'zod'
import { NotFoundError, ValidationError } from '../errors'
import type { SqlClient } from '../postgres/sql'
import { SqlStore } from './sqlStore'

export interface MealPlanEntry {
  readonly _id: string
  readonly day: string
  readonly libraryId: string
}

const row = z.object({
  public_id: z.string(),
  day: z.string(),
  library_id: z.string()
})

const toEntry = (value: unknown): MealPlanEntry => {
  const { public_id, day, library_id } = row.parse(value)
  return { _id: public_id, day, libraryId: library_id }
}

/** A real calendar day, "YYYY-MM-DD". */
const day = z.string().refine((value) => {
  const parsed = new Date(`${value}T00:00:00Z`)
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  )
}, 'Not a calendar day (YYYY-MM-DD)')

const libraryId = z.string().trim().min(1).max(100)

const check = <T>(schema: z.ZodType<T>, value: unknown, what: string): T => {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw new ValidationError(`Invalid ${what}`)
  return parsed.data
}

/** Safety cap on meal plan entries returned in one range query. */
export const MAX_MEAL_PLAN_ENTRIES = 500

const COLUMNS = 'e.public_id, e.day::text as day, e.library_id'
const OWN = `from meal_plan_entries e join users u on u.id = e.user_id
  where u.public_id = $1`

export class MealPlanApi extends SqlStore {
  /** The user's entries from `from` to `to` (inclusive), by day. */
  public getEntries = async ({
    userId,
    from,
    to
  }: {
    userId: string
    from: string
    to: string
  }): Promise<MealPlanEntry[]> => {
    const range = [check(day, from, 'from day'), check(day, to, 'to day')]
    return (
      await this.sql.query(
        `select ${COLUMNS} ${OWN} and e.day between $2::date and $3::date
         order by e.day, e.id
         limit $4`,
        [userId, ...range, MAX_MEAL_PLAN_ENTRIES]
      )
    ).map(toEntry)
  }

  /** Puts a recipe on a day; the same recipe on the same day is kept once. */
  public addEntry = async (input: {
    userId: string
    day: string
    libraryId: string
  }): Promise<MealPlanEntry> => {
    const when = check(day, input.day, 'day')
    const recipe = check(libraryId, input.libraryId, 'recipe id')
    const [saved] = await this.sql.query(
      `insert into meal_plan_entries (user_id, day, library_id)
       select u.id, $2::date, $3 from users u where u.public_id = $1
       on conflict (user_id, day, library_id)
         do update set library_id = excluded.library_id
       returning public_id, day::text as day, library_id`,
      [input.userId, when, recipe]
    )
    if (saved === undefined) throw new NotFoundError('Could not find user')
    return toEntry(saved)
  }

  /** Moves an entry to another day; if the recipe is already there the two merge. */
  public moveEntry = async ({
    userId,
    entryId,
    day: to
  }: {
    userId: string
    entryId: string
    day: string
  }): Promise<MealPlanEntry> => {
    const when = check(day, to, 'day')
    return this.sql.transaction(async (tx: SqlClient) => {
      const [current] = await tx.query(
        `select e.id, e.user_id, e.library_id ${OWN} and e.public_id = $2`,
        [userId, entryId]
      )
      if (current === undefined) throw new NotFoundError('Entry not found')
      const [clash] = await tx.query(
        `select ${COLUMNS} from meal_plan_entries e
         where e.user_id = $1 and e.day = $2::date and e.library_id = $3
           and e.id <> $4`,
        [current['user_id'], when, current['library_id'], current['id']]
      )
      if (clash !== undefined) {
        await tx.query('delete from meal_plan_entries where id = $1', [
          current['id']
        ])
        return toEntry(clash)
      }
      const [moved] = await tx.query(
        `update meal_plan_entries set day = $2::date where id = $1
         returning public_id, day::text as day, library_id`,
        [current['id'], when]
      )
      return toEntry(moved)
    })
  }

  /** Removes an entry the user owns. */
  public removeEntry = async ({
    userId,
    entryId
  }: {
    userId: string
    entryId: string
  }): Promise<void> => {
    const removed = await this.sql.query(
      `delete from meal_plan_entries e using users u
       where u.id = e.user_id and u.public_id = $1 and e.public_id = $2
       returning e.id`,
      [userId, entryId]
    )
    if (removed.length === 0) throw new NotFoundError('Entry not found')
  }
}
