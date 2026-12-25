import type { ApolloClient } from '@apollo/client'
import {
  ADD_HOUSEHOLD_ITEM,
  ADD_MEAL_PLAN_ENTRY,
  MOVE_MEAL_PLAN_ENTRY,
  REMOVE_HOUSEHOLD_ITEM,
  REMOVE_MEAL_PLAN_ENTRY,
  REMOVE_RECIPE,
  SAVE_RECIPE,
  SET_HOUSEHOLD_ITEM_CHECKED
} from '../../lib/apollo/graphQL/mutations'
import {
  GET_HOUSEHOLD_ITEMS,
  GET_MEAL_PLAN,
  GET_SAVED_RECIPES
} from '../../lib/apollo/graphQL/queries'
import type { RecipeInput } from '../../types/payloads'
import { queueStore, rememberServerId, serverIdOf } from './offlineQueue'
import type { QueuedMutation } from './syncQueue'
import { syncQueued } from './syncQueue'
import type { SyncResult } from './syncQueue'

/**
 * B.9 wiring: replays the offline queue against the existing GraphQL mutations,
 * oldest first, after last-write-wins. Items made offline carry a local
 * `offline-` id; once their add is synced, the server id is remembered and later
 * queued changes to that item use it.
 */

type Client = Pick<ApolloClient<unknown>, 'mutate'>

const record = (payload: unknown): Record<string, unknown> => {
  if (typeof payload !== 'object' || payload === null)
    throw new Error('offline sync: bad payload')
  return payload as Record<string, unknown>
}

const text = (payload: Record<string, unknown>, field: string): string => {
  const value = payload[field]
  if (typeof value !== 'string')
    throw new Error('offline sync: bad payload field ' + field)
  return value
}

/** Sends one queued mutation. Throws when it fails, so it stays queued. */
export const sendQueued = async (
  client: Client,
  mutation: QueuedMutation
): Promise<void> => {
  const p = record(mutation.payload)
  switch (mutation.kind) {
    case 'saveRecipe': {
      const result = await client.mutate({
        mutation: SAVE_RECIPE,
        variables: { input: p['input'] as RecipeInput }
      })
      const saved = result.data?.saveRecipe
      if (saved) rememberServerId(text(p, 'localId'), saved._id)
      return
    }
    case 'removeRecipe':
      await client.mutate({
        mutation: REMOVE_RECIPE,
        variables: { recipeId: serverIdOf(text(p, 'recipeId')) }
      })
      return
    case 'addMealPlanEntry': {
      const result = await client.mutate({
        mutation: ADD_MEAL_PLAN_ENTRY,
        variables: { day: text(p, 'day'), libraryId: text(p, 'libraryId') }
      })
      const added = result.data?.addMealPlanEntry
      if (added) rememberServerId(text(p, 'localId'), added._id)
      return
    }
    case 'moveMealPlanEntry':
      await client.mutate({
        mutation: MOVE_MEAL_PLAN_ENTRY,
        variables: { id: serverIdOf(text(p, 'id')), day: text(p, 'day') }
      })
      return
    case 'removeMealPlanEntry':
      await client.mutate({
        mutation: REMOVE_MEAL_PLAN_ENTRY,
        variables: { id: serverIdOf(text(p, 'id')) }
      })
      return
    case 'addHouseholdItem': {
      const ingredientId = p['ingredientId']
      const result = await client.mutate({
        mutation: ADD_HOUSEHOLD_ITEM,
        variables: {
          name: text(p, 'name'),
          ingredientId: typeof ingredientId === 'string' ? ingredientId : null
        }
      })
      const added = result.data?.addHouseholdItem
      if (added) {
        rememberServerId(text(p, 'localId'), added._id)
        if (p['checked'] === true)
          await client.mutate({
            mutation: SET_HOUSEHOLD_ITEM_CHECKED,
            variables: { itemId: added._id, checked: true }
          })
      }
      return
    }
    case 'setHouseholdItemChecked':
      await client.mutate({
        mutation: SET_HOUSEHOLD_ITEM_CHECKED,
        variables: {
          itemId: serverIdOf(text(p, 'itemId')),
          checked: p['checked'] === true
        }
      })
      return
    case 'removeHouseholdItem':
      await client.mutate({
        mutation: REMOVE_HOUSEHOLD_ITEM,
        variables: { itemId: serverIdOf(text(p, 'itemId')) }
      })
      return
    default:
      throw new Error('offline sync: unknown mutation ' + mutation.kind)
  }
}

let running: Promise<SyncResult> | null = null

const replay = async (client: Client): Promise<SyncResult> => {
  const result = await syncQueued(queueStore(), (m) => sendQueued(client, m))
  if (result.sent > 0) {
    // Read the synced lists back, so local ids are replaced by the server's.
    await (client as ApolloClient<unknown>)
      .refetchQueries({
        include: [GET_SAVED_RECIPES, GET_HOUSEHOLD_ITEMS, GET_MEAL_PLAN]
      })
      .catch(() => undefined)
  }
  return result
}

/**
 * Replays the queue once; a second call while one is running joins it.
 * Resolves the sync result (failed: 1 when a mutation could not be sent).
 */
export const replayQueue = (client: Client): Promise<SyncResult> => {
  if (running === null)
    running = replay(client).finally(() => {
      running = null
    })
  return running
}
