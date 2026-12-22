/*
 * B.12: a user's inventory in Postgres (`inventory_items`). Every query is scoped to the
 * user by their public id, so one user can never read or change another's items (the
 * stand-in for the Supabase RLS the plan assumes). `_id` is the item's public id.
 */
import { z } from 'zod'
import { NotFoundError } from '../errors'
import type { SqlClient } from '../postgres/sql'
import {
  parseInventoryItem,
  type InventoryItemFields
} from '../utils/inventory'
import { SqlStore } from './sqlStore'

export interface InventoryItem extends InventoryItemFields {
  readonly _id: string
}

const row = z.object({
  _id: z.string(),
  name: z.string(),
  ingredientId: z.string().nullable(),
  quantity: z.number(),
  unit: z.string().nullable(),
  expiresAt: z.string().nullable(),
  location: z.string().nullable()
})

const COLUMNS = `i.public_id as "_id", i.name, i.ingredient_id as "ingredientId",
  i.quantity::float8 as quantity, i.unit,
  to_char(i.expires_at, 'YYYY-MM-DD') as "expiresAt", i.location`

const toItem = (value: unknown): InventoryItem => row.parse(value)

const values = (item: InventoryItemFields) => [
  item.name,
  item.ingredientId,
  item.quantity,
  item.unit,
  item.expiresAt,
  item.location
]

/** Safety cap on inventory items returned in one query. */
export const MAX_INVENTORY_LIST = 1000

const missingUser = () => new NotFoundError('Could not find user')

export class InventoryApi extends SqlStore {
  /** The user's items, oldest first. */
  public listItems = async ({ userId }: { userId: string }) =>
    (
      await this.sql.query(
        `select ${COLUMNS} from inventory_items i
         join users u on u.id = i.user_id
         where u.public_id = $1 order by i.id
         limit $2`,
        [userId, MAX_INVENTORY_LIST]
      )
    ).map(toItem)

  /** Adds all the items or none (one transaction). */
  public addItems = async ({
    userId,
    items
  }: {
    userId: string
    items: ReadonlyArray<unknown>
  }): Promise<InventoryItem[]> => {
    const parsed = items.map(parseInventoryItem)
    if (parsed.length === 0) return []
    return this.sql.transaction(async (tx: SqlClient) => {
      const [owner] = await tx.query(
        'select id from users where public_id = $1 limit 1',
        [userId]
      )
      if (owner === undefined) throw missingUser()
      const rows = await tx.query(
        `with inserted as (
           insert into inventory_items
             (user_id, name, ingredient_id, quantity, unit, expires_at, location)
           select $1, t.name, t.ingredient_id, t.quantity, t.unit, t.expires_at, t.location
           from unnest(
             $2::text[], $3::text[], $4::numeric[], $5::text[],
             $6::date[], $7::text[]
           ) with ordinality as t(
             name, ingredient_id, quantity, unit, expires_at, location, ord
           )
           order by t.ord
           returning *
         )
         select ${COLUMNS} from inserted i order by i.id`,
        [
          owner['id'],
          parsed.map((item) => item.name),
          parsed.map((item) => item.ingredientId),
          parsed.map((item) => item.quantity),
          parsed.map((item) => item.unit),
          parsed.map((item) => item.expiresAt),
          parsed.map((item) => item.location)
        ]
      )
      return rows.map(toItem)
    })
  }

  /** Replaces the editable fields of one of the user's items. */
  public updateItem = async ({
    userId,
    itemId,
    item
  }: {
    userId: string
    itemId: string
    item: unknown
  }): Promise<InventoryItem> => {
    const [updated] = await this.sql.query(
      `with updated as (
         update inventory_items i
         set name = $3, ingredient_id = $4, quantity = $5, unit = $6,
             expires_at = $7, location = $8, updated_at = now()
         from users u
         where i.public_id = $1 and u.id = i.user_id and u.public_id = $2
         returning i.*
       )
       select ${COLUMNS} from updated i`,
      [itemId, userId, ...values(parseInventoryItem(item))]
    )
    if (updated === undefined) throw notFound()
    return toItem(updated)
  }

  public removeItem = async ({
    userId,
    itemId
  }: {
    userId: string
    itemId: string
  }): Promise<void> => {
    const deleted = await this.sql.query(
      `delete from inventory_items i using users u
       where i.public_id = $1 and u.id = i.user_id and u.public_id = $2
       returning i.id`,
      [itemId, userId]
    )
    if (deleted.length === 0) throw notFound()
  }
}

const notFound = () => new NotFoundError('Inventory item does not exist!')
