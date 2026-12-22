import { useQuery, useMutation } from '@apollo/client'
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
  const run = (request: Promise<unknown>) => {
    setError('')
    request.catch(fail)
  }
  return {
    entries,
    error,
    add: (libraryId: string, day: string): void => {
      if (loggedIn) run(addEntry({ variables: { day, libraryId } }))
      else
        updateLocal((previous) =>
          planReducer(previous, { type: 'add', id: newId(), day, libraryId })
        )
    },
    move: (id: string, day: string): void => {
      if (loggedIn) run(moveEntry({ variables: { id, day } }))
      else
        updateLocal((previous) =>
          planReducer(previous, { type: 'move', id, day })
        )
    },
    remove: (id: string): void => {
      if (loggedIn) run(removeEntry({ variables: { id } }))
      else
        updateLocal((previous) => planReducer(previous, { type: 'remove', id }))
    }
  }
}
