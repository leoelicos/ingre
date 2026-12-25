/*
 * A.3 household lists. Pure polling (locked decision: no WebSockets): both queries re-ask the
 * server every POLL_INTERVAL_MS, so a change made on another device shows up within that.
 * Changes you make show at once (optimistic) and Apollo takes them back when the server refuses.
 */
import { useState } from 'react'
import { useApolloClient, useMutation, useQuery } from '@apollo/client'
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
import {
  dropQueuedChange,
  offlineSyncOn,
  queueAfterFailure,
  queueChange,
  queuedChange,
  replaceQueuedChange,
  shouldQueueNow
} from '../sync/offlineGate'
import type { OfflineChange } from '../sync/offlineGate'
import { isOfflineId, newOfflineId } from '../sync/offlineQueue'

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
  const { cache } = useApolloClient()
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

  /* B.9: changes made offline wait in the offline queue and show on the cached list. */
  const showItem = (item: HouseholdItem) =>
    appendItem(cache, { addHouseholdItem: item })
  const showChecked = (itemId: string, checked: boolean) =>
    cache.updateQuery({ query: GET_HOUSEHOLD_ITEMS }, (cached) =>
      cached === null
        ? cached
        : {
            getHouseholdItems: cached.getHouseholdItems.map((entry) =>
              entry._id === itemId ? { ...entry, checked } : entry
            )
          }
    )

  const addLater = async (name: string) => {
    const localId = newOfflineId()
    await queueChange({
      key: 'household-add:' + localId,
      kind: 'addHouseholdItem',
      payload: { name, ingredientId: null, localId, checked: false }
    })
    showItem({
      __typename: 'HouseholdItem',
      _id: localId,
      name,
      ingredientId: null,
      checked: false
    })
  }

  const toggleLater = async (item: HouseholdItem) => {
    const checked = !item.checked
    if (isOfflineId(item._id)) {
      const queued = await queuedChange('household-add:' + item._id)
      if (queued !== undefined) {
        await replaceQueuedChange('household-add:' + item._id, {
          ...(queued.payload as object),
          checked
        })
        showChecked(item._id, checked)
        return
      }
    }
    await queueChange({
      key: 'household:' + item._id,
      kind: 'setHouseholdItemChecked',
      payload: { itemId: item._id, checked }
    })
    showChecked(item._id, checked)
  }

  const removeLater = async (item: HouseholdItem) => {
    if (
      isOfflineId(item._id) &&
      (await dropQueuedChange('household-add:' + item._id)) > 0
    ) {
      dropItem(cache, item._id)
      return
    }
    await dropQueuedChange('household:' + item._id)
    await queueChange({
      key: 'household:' + item._id,
      kind: 'removeHouseholdItem',
      payload: { itemId: item._id }
    })
    dropItem(cache, item._id)
  }

  /**
   * B.9: sends a change. With onError, Apollo resolves with the error instead of
   * rejecting. When the server could not be reached and the
   * flag is on, the change waits in the queue and `show` puts it on the list.
   */
  const sendOrQueue = async (
    send: () => Promise<{ error?: unknown; errors?: unknown }>,
    change: () => OfflineChange,
    show: () => void
  ): Promise<void> => {
    const outcome = await send()
    const error = outcome.error ?? outcome.errors
    if (error === undefined || error === null) return
    if (offlineSyncOn() && (await queueAfterFailure(error, change()))) show()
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
    add: act(async (name: string) => {
      if (shouldQueueNow()) {
        await addLater(name)
        return
      }
      const localId = newOfflineId()
      await sendOrQueue(
        () =>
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
          }),
        () => ({
          key: 'household-add:' + localId,
          kind: 'addHouseholdItem',
          payload: { name, ingredientId: null, localId, checked: false }
        }),
        () =>
          showItem({
            __typename: 'HouseholdItem',
            _id: localId,
            name,
            ingredientId: null,
            checked: false
          })
      )
    }),
    toggle: act(async (item: HouseholdItem) => {
      if (shouldQueueNow()) {
        await toggleLater(item)
        return
      }
      await sendOrQueue(
        () =>
          checkMutation({
            variables: { itemId: item._id, checked: !item.checked },
            optimisticResponse: {
              setHouseholdItemChecked: { ...item, checked: !item.checked }
            }
          }),
        () => ({
          key: 'household:' + item._id,
          kind: 'setHouseholdItemChecked',
          payload: { itemId: item._id, checked: !item.checked }
        }),
        () => showChecked(item._id, !item.checked)
      )
    }),
    remove: act(async (item: HouseholdItem) => {
      if (shouldQueueNow()) {
        await removeLater(item)
        return
      }
      await sendOrQueue(
        () =>
          removeMutation({
            variables: { itemId: item._id },
            optimisticResponse: { removeHouseholdItem: true },
            update: (cache) => dropItem(cache, item._id)
          }),
        () => ({
          key: 'household:' + item._id,
          kind: 'removeHouseholdItem',
          payload: { itemId: item._id }
        }),
        () => dropItem(cache, item._id)
      )
    })
  }
}
