import { isEnabled, resolveFlags } from '../flags/flags'

/**
 * B.9 wiring: decides whether a change should wait in the offline queue.
 * The queue itself is loaded on demand, so nothing of it is in the entry bundle
 * and nothing happens while the `offlinesync` flag is off.
 */

/** The mutations that can wait in the offline queue. */
export type OfflineKind =
  | 'saveRecipe'
  | 'removeRecipe'
  | 'addMealPlanEntry'
  | 'moveMealPlanEntry'
  | 'removeMealPlanEntry'
  | 'addHouseholdItem'
  | 'setHouseholdItemChecked'
  | 'removeHouseholdItem'

export interface OfflineChange {
  readonly key: string
  readonly kind: OfflineKind
  readonly payload: unknown
}

/** Whether the `offlinesync` flag is on for this device. */
export const offlineSyncOn = (): boolean =>
  isEnabled('offlinesync', resolveFlags(window.location.search))

/** Whether the browser says it is offline. */
export const browserOffline = (): boolean => navigator.onLine === false

/** A failed request that never reached the server (offline, or the connection dropped). */
export const isNetworkFailure = (error: unknown): boolean => {
  if (browserOffline()) return true
  if (typeof error !== 'object' || error === null) return false
  const { networkError } = error as { networkError?: unknown }
  if (networkError !== undefined && networkError !== null) return true
  return error instanceof TypeError
}

/** Whether a change made now should wait in the queue instead of being sent. */
export const shouldQueueNow = (): boolean => offlineSyncOn() && browserOffline()

/** Queues a change; resolves false (and queues nothing) while the flag is off. */
export const queueChange = async (change: OfflineChange): Promise<boolean> => {
  if (!offlineSyncOn()) return false
  const queue = await import('./offlineQueue')
  await queue.queueMutation(change.key, change.kind, change.payload)
  return true
}

/**
 * Queues a change that failed to send because the server could not be reached.
 * Resolves false when the flag is off or the failure is not a network failure.
 */
export const queueAfterFailure = async (
  error: unknown,
  change: OfflineChange
): Promise<boolean> =>
  offlineSyncOn() && isNetworkFailure(error) ? queueChange(change) : false

/** Drops the queued changes with this key; resolves how many were dropped (0 when the flag is off). */
export const dropQueuedChange = async (key: string): Promise<number> => {
  if (!offlineSyncOn()) return 0
  const queue = await import('./offlineQueue')
  return queue.dropQueued(key)
}

/** The queued change with this key, if there is one. */
export const queuedChange = async (
  key: string
): Promise<{ payload: unknown } | undefined> => {
  if (!offlineSyncOn()) return undefined
  const queue = await import('./offlineQueue')
  return queue.findQueued(key)
}

/** Replaces the payload of the queued change with this key, keeping its place in the queue. */
export const replaceQueuedChange = async (
  key: string,
  payload: unknown
): Promise<void> => {
  if (!offlineSyncOn()) return
  const queue = await import('./offlineQueue')
  const found = await queue.findQueued(key)
  if (found !== undefined) await queue.queueStore().put({ ...found, payload })
}

/** The server id of an item made offline, once its add has been synced. */
export const resolveOfflineId = async (id: string): Promise<string> => {
  if (!offlineSyncOn()) return id
  const queue = await import('./offlineQueue')
  return queue.serverIdOf(id)
}
