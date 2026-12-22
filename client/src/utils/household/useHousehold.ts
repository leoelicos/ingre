/*
 * A.3 household lists. Pure polling (locked decision: no WebSockets): both queries re-ask the
 * server every POLL_INTERVAL_MS, so a change made on another device shows up within that.
 * Changes you make show at once (optimistic) and Apollo takes them back when the server refuses.
 */
import { useState } from 'react'
import { useMutation, useQuery } from '@apollo/client'
import {
  ADD_HOUSEHOLD_ITEM,
  CREATE_HOUSEHOLD,
  JOIN_HOUSEHOLD,
  LEAVE_HOUSEHOLD,
  REMOVE_HOUSEHOLD_ITEM,
  SET_HOUSEHOLD_ITEM_CHECKED
} from '../../lib/apollo/graphQL/mutations'
import {
  GET_HOUSEHOLD,
  GET_HOUSEHOLD_ITEMS
} from '../../lib/apollo/graphQL/queries'
import type {
  Household,
  HouseholdItem
} from '../../lib/apollo/graphQL/typedefs'
import { appendItem, dropItem } from './householdCache'

/** Within the plan's 5 to 10 seconds. */
export const POLL_INTERVAL_MS = 5000

/** What went wrong, for the message: a join (bad code) or any other change. */
export type Failure = 'join' | 'change'

let pending = 0
/** An id for an item the server has not confirmed yet. */
const pendingId = (): string => {
  pending += 1
  return `pending-${pending}`
}

/** Polling failures keep the last answer on screen; only a first load that fails is an error. */
interface Polled<T> {
  data?: T | undefined
  previousData?: T | undefined
  error?: unknown
}

const answer = <T>(query: Polled<T>): T | undefined =>
  query.data ?? query.previousData

const cannotLoad = <T>(query: Polled<T>): boolean =>
  query.error !== undefined && answer(query) === undefined

export const useHousehold = () => {
  const [failure, setFailure] = useState<Failure | null>(null)
  const fail = (kind: Failure) => () => setFailure(kind)

  const householdQuery = useQuery(GET_HOUSEHOLD, {
    pollInterval: POLL_INTERVAL_MS
  })
  const household: Household | null =
    answer(householdQuery)?.getHousehold ?? null
  const itemsQuery = useQuery(GET_HOUSEHOLD_ITEMS, {
    pollInterval: POLL_INTERVAL_MS,
    skip: household === null
  })
  const items: HouseholdItem[] = answer(itemsQuery)?.getHouseholdItems ?? []

  const [createMutation] = useMutation(CREATE_HOUSEHOLD, {
    refetchQueries: [GET_HOUSEHOLD],
    awaitRefetchQueries: true,
    onError: fail('change')
  })
  const [joinMutation] = useMutation(JOIN_HOUSEHOLD, {
    refetchQueries: [GET_HOUSEHOLD],
    awaitRefetchQueries: true,
    onError: fail('join')
  })
  const [leaveMutation] = useMutation(LEAVE_HOUSEHOLD, {
    refetchQueries: [GET_HOUSEHOLD],
    awaitRefetchQueries: true,
    // the old household's list must not show under the next one
    update: (cache) => cache.evict({ fieldName: 'getHouseholdItems' }),
    onError: fail('change')
  })
  const [addMutation] = useMutation(ADD_HOUSEHOLD_ITEM, {
    update: (cache, { data }) => appendItem(cache, data),
    onError: fail('change')
  })
  const [checkMutation] = useMutation(SET_HOUSEHOLD_ITEM_CHECKED, {
    onError: fail('change')
  })
  const [removeMutation] = useMutation(REMOVE_HOUSEHOLD_ITEM, {
    onError: fail('change')
  })

  /** Every action clears the last message first. */
  const act =
    <A extends unknown[]>(run: (...args: A) => Promise<unknown>) =>
    async (...args: A): Promise<void> => {
      setFailure(null)
      await run(...args)
    }

  return {
    household,
    items,
    loading: householdQuery.loading && answer(householdQuery) === undefined,
    loadingItems: itemsQuery.loading && answer(itemsQuery) === undefined,
    cannotLoad: cannotLoad(householdQuery) || cannotLoad(itemsQuery),
    retry: () => {
      void householdQuery.refetch()
      if (household !== null) void itemsQuery.refetch()
    },
    failure,
    create: act(() => createMutation()),
    join: act((code: string) => joinMutation({ variables: { code } })),
    leave: act(() => leaveMutation()),
    add: act((name: string) =>
      addMutation({
        variables: { name, ingredientId: null },
        optimisticResponse: {
          addHouseholdItem: {
            __typename: 'HouseholdItem',
            _id: pendingId(),
            name,
            ingredientId: null,
            checked: false
          }
        }
      })
    ),
    toggle: act((item: HouseholdItem) =>
      checkMutation({
        variables: { itemId: item._id, checked: !item.checked },
        optimisticResponse: {
          setHouseholdItemChecked: { ...item, checked: !item.checked }
        }
      })
    ),
    remove: act((item: HouseholdItem) =>
      removeMutation({
        variables: { itemId: item._id },
        optimisticResponse: { removeHouseholdItem: true },
        update: (cache) => dropItem(cache, item._id)
      })
    )
  }
}
