import { InvalidInputError } from '../../../errors'
import { requireUser } from '../../../utils/requireUser'
import { MAX_INVENTORY_BATCH } from '../../../utils/inventory'
import type { InventoryItemInput } from '../../generated/graphql'
import type { MyContext } from '../../types'

/** B.12: the signed-in user's inventory. Each call is scoped to that user. */
export const inventoryItems = (
  _parent: unknown,
  _args: unknown,
  { dataSources, user }: MyContext
) => dataSources.inventoryApi.listItems({ userId: requireUser(user)._id })

export const addInventoryItems = (
  _parent: unknown,
  { items }: { items: InventoryItemInput[] },
  { dataSources, user }: MyContext
) => {
  const { _id } = requireUser(user)
  if (items.length > MAX_INVENTORY_BATCH)
    throw new InvalidInputError(
      `Add at most ${MAX_INVENTORY_BATCH} items at a time`
    )
  return dataSources.inventoryApi.addItems({ userId: _id, items })
}

export const updateInventoryItem = (
  _parent: unknown,
  { _id: itemId, input }: { _id: string; input: InventoryItemInput },
  { dataSources, user }: MyContext
) =>
  dataSources.inventoryApi.updateItem({
    userId: requireUser(user)._id,
    itemId,
    item: input
  })

export const removeInventoryItem = async (
  _parent: unknown,
  { _id: itemId }: { _id: string },
  { dataSources, user }: MyContext
): Promise<boolean> => {
  await dataSources.inventoryApi.removeItem({
    userId: requireUser(user)._id,
    itemId
  })
  return true
}
