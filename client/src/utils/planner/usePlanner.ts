import { useApolloClient, useQuery, useMutation } from '@apollo/client'
import { useState } from 'react'
import { translate } from '../../i18n'
import {
  ADD_MEAL_PLAN_ENTRY,
  MOVE_MEAL_PLAN_ENTRY,
  REMOVE_MEAL_PLAN_ENTRY
} from '../../lib/apollo/graphQL/mutations'
import { GET_MEAL_PLAN } from '../../lib/apollo/graphQL/queries'
import { useStored } from '../storage/useStored'
import type { PlanEntry } from './planner'
import { PLAN_KEY, addDays, parsePlan, planReducer } from './planner'
import {
  dropQueuedChange,
  offlineSyncOn,
  queueAfterFailure,
  queueChange,
  queuedChange,
  replaceQueuedChange,
  shouldQueueNow
} from '../sync/offlineGate'
import { isOfflineId, newOfflineId } from '../sync/offlineQueue'

const newId = (): string =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`

/**
 * The meal plan for the week starting on `monday` (A.13). Signed out it lives on the device
 * and changes through planReducer; signed in the server keeps it, each change is a mutation,
 * and the week is read back after it. A reload shows the same plan either way.
 */
export const usePlanner = (loggedIn: boolean, monday: string) => {
  const from = monday
  const to = addDays(monday, 6)
  const { cache } = useApolloClient()
  const [local, updateLocal] = useStored<readonly PlanEntry[]>(
    PLAN_KEY,
    parsePlan,
    []
  )
  const { data } = useQuery(GET_MEAL_PLAN, {
    skip: !loggedIn,
    variables: { from, to }
  })
  const [error, setError] = useState('')
  const refresh = { refetchQueries: [GET_MEAL_PLAN], awaitRefetchQueries: true }
  const [addEntry] = useMutation(ADD_MEAL_PLAN_ENTRY, refresh)
  const [moveEntry] = useMutation(MOVE_MEAL_PLAN_ENTRY, refresh)
  const [removeEntry] = useMutation(REMOVE_MEAL_PLAN_ENTRY, refresh)
  const all: readonly PlanEntry[] = loggedIn
    ? (data?.getMealPlan ?? []).map(({ _id, day, libraryId }) => ({
        id: _id,
        day,
        libraryId
      }))
    : local
  const entries = all.filter((entry) => entry.day >= from && entry.day <= to)
  const fail = () => setError(translate('planner.failed'))

  /** B.9: the cached week, edited in place while a change waits to sync. */
  const editCache = (
    change: (
      list: readonly { _id: string; day: string; libraryId: string }[]
    ) => { _id: string; day: string; libraryId: string }[]
  ) =>
    cache.updateQuery(
      { query: GET_MEAL_PLAN, variables: { from, to } },
      (cached) => ({ getMealPlan: change(cached?.getMealPlan ?? []) })
    )

  type Change = Parameters<typeof queueChange>[0]

  /** Queues a change, then shows it; a queued add that is edited is edited in the queue. */
  const later = async (change: Change, show: () => void) => {
    await queueChange(change)
    show()
  }

  const addLater = (libraryId: string, day: string) => {
    const localId = newOfflineId()
    return later(
      {
        key: 'plan-add:' + localId,
        kind: 'addMealPlanEntry',
        payload: { day, libraryId, localId }
      },
      () => editCache((list) => [...list, { _id: localId, day, libraryId }])
    )
  }

  const moveLater = async (id: string, day: string) => {
    if (isOfflineId(id)) {
      const queued = await queuedChange('plan-add:' + id)
      if (queued !== undefined) {
        await replaceQueuedChange('plan-add:' + id, {
          ...(queued.payload as object),
          day
        })
        editCache((list) => list.map((e) => (e._id === id ? { ...e, day } : e)))
        return
      }
    }
    await later(
      { key: 'plan:' + id, kind: 'moveMealPlanEntry', payload: { id, day } },
      () =>
        editCache((list) => list.map((e) => (e._id === id ? { ...e, day } : e)))
    )
  }

  const removeLater = async (id: string) => {
    const drop = () => editCache((list) => list.filter((e) => e._id !== id))
    if (isOfflineId(id) && (await dropQueuedChange('plan-add:' + id)) > 0) {
      drop()
      return
    }
    await dropQueuedChange('plan:' + id)
    await later(
      { key: 'plan:' + id, kind: 'removeMealPlanEntry', payload: { id } },
      drop
    )
  }

  return {
    entries,
    error,
    add: (libraryId: string, day: string): void => {
      if (!loggedIn) {
        updateLocal((previous) =>
          planReducer(previous, { type: 'add', id: newId(), day, libraryId })
        )
        return
      }
      setError('')
      if (shouldQueueNow()) {
        addLater(libraryId, day).catch(fail)
        return
      }
      addEntry({ variables: { day, libraryId } }).catch((error: unknown) => {
        if (!offlineSyncOn()) {
          fail()
          return
        }
        const localId = newOfflineId()
        queueAfterFailure(error, {
          key: 'plan-add:' + localId,
          kind: 'addMealPlanEntry',
          payload: { day, libraryId, localId }
        })
          .then((queued) =>
            queued
              ? editCache((list) => [...list, { _id: localId, day, libraryId }])
              : fail()
          )
          .catch(fail)
      })
    },
    move: (id: string, day: string): void => {
      if (!loggedIn) {
        updateLocal((previous) =>
          planReducer(previous, { type: 'move', id, day })
        )
        return
      }
      setError('')
      if (shouldQueueNow()) {
        moveLater(id, day).catch(fail)
        return
      }
      moveEntry({ variables: { id, day } }).catch((error: unknown) => {
        if (!offlineSyncOn()) {
          fail()
          return
        }
        queueAfterFailure(error, {
          key: 'plan:' + id,
          kind: 'moveMealPlanEntry',
          payload: { id, day }
        })
          .then((queued) =>
            queued
              ? editCache((list) =>
                  list.map((e) => (e._id === id ? { ...e, day } : e))
                )
              : fail()
          )
          .catch(fail)
      })
    },
    remove: (id: string): void => {
      if (!loggedIn) {
        updateLocal((previous) => planReducer(previous, { type: 'remove', id }))
        return
      }
      setError('')
      if (shouldQueueNow()) {
        removeLater(id).catch(fail)
        return
      }
      removeEntry({ variables: { id } }).catch((error: unknown) => {
        if (!offlineSyncOn()) {
          fail()
          return
        }
        queueAfterFailure(error, {
          key: 'plan:' + id,
          kind: 'removeMealPlanEntry',
          payload: { id }
        })
          .then((queued) =>
            queued
              ? editCache((list) => list.filter((e) => e._id !== id))
              : fail()
          )
          .catch(fail)
      })
    }
  }
}
