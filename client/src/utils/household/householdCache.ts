/* A.3: small pure edits to the cached household list, so the hook's optimistic updates stay one-liners. */
import type { ApolloCache } from '@apollo/client'
import { GET_HOUSEHOLD_ITEMS } from '../../lib/apollo/graphQL/queries'
import type { HouseholdItem } from '../../lib/apollo/graphQL/typedefs'

type Items = readonly HouseholdItem[]

/** The list is replaced whole by each poll (and by our own edits), so Apollo need not warn about it. */
export const HOUSEHOLD_TYPE_POLICIES = {
  Query: { fields: { getHouseholdItems: { merge: false } } }
} as const

/** The list with this item last, or swapped in place when it is already there. */
export const withItem = (items: Items, item: HouseholdItem): HouseholdItem[] =>
  items.some((entry) => entry._id === item._id)
    ? items.map((entry) => (entry._id === item._id ? item : entry))
    : [...items, item]

export const withoutItem = (items: Items, itemId: string): HouseholdItem[] =>
  items.filter((entry) => entry._id !== itemId)

/** A cached list edited by `change`; a list that is not cached yet counts as empty. */
export const updateItems = (
  data: { getHouseholdItems: HouseholdItem[] } | null,
  change: (items: Items) => Items
): { getHouseholdItems: HouseholdItem[] } => ({
  getHouseholdItems: [...change(data?.getHouseholdItems ?? [])]
})

/** After an add: the new item goes on the cached list (and the optimistic one is swapped for it). */
export const appendItem = (
  cache: ApolloCache<unknown>,
  data: { addHouseholdItem: HouseholdItem } | null | undefined
): void => {
  if (data === null || data === undefined) return
  const added = data.addHouseholdItem
  cache.updateQuery({ query: GET_HOUSEHOLD_ITEMS }, (cached) =>
    updateItems(cached, (items) => withItem(items, added))
  )
}

export const dropItem = (cache: ApolloCache<unknown>, itemId: string): void => {
  cache.updateQuery({ query: GET_HOUSEHOLD_ITEMS }, (cached) =>
    updateItems(cached, (items) => withoutItem(items, itemId))
  )
}
