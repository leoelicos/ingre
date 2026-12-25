import { readStored, writeStored } from '../storage/storage'
import type { QueueStore, QueuedMutation } from './syncQueue'
import { enqueue } from './syncQueue'

/**
 * B.9 wiring: the offline sync queue kept in localStorage, so changes made offline
 * survive a reload. It uses the B.9 engine (enqueue, last-write-wins, syncQueued).
 */

export const SYNC_QUEUE_KEY = 'ingre.syncQueue'
/** Local ids of items made offline, mapped to the server ids they got on sync. */
export const SYNC_IDS_KEY = 'ingre.syncIds'

/** Ids given on this device to items created while offline. */
export const OFFLINE_ID_PREFIX = 'offline-'

export const newOfflineId = (): string =>
  OFFLINE_ID_PREFIX + crypto.randomUUID()

export const isOfflineId = (id: string): boolean =>
  id.startsWith(OFFLINE_ID_PREFIX)

const isMutation = (value: unknown): value is QueuedMutation => {
  if (typeof value !== 'object' || value === null) return false
  const m = value as Record<string, unknown>
  return (
    typeof m['clientId'] === 'string' &&
    typeof m['key'] === 'string' &&
    typeof m['kind'] === 'string' &&
    typeof m['updatedAt'] === 'number'
  )
}

/** The stored queue; anything that is not a list of mutations counts as empty. */
export const parseQueue = (value: unknown): QueuedMutation[] | null =>
  Array.isArray(value) && value.every(isMutation) ? value : null

/** Queue store backed by localStorage. */
export class LocalStorageQueueStore implements QueueStore {
  constructor(private readonly storage: Storage = localStorage) {}

  async all(): Promise<QueuedMutation[]> {
    return readStored(SYNC_QUEUE_KEY, parseQueue, [], this.storage)
  }

  async put(mutation: QueuedMutation): Promise<void> {
    const rest = (await this.all()).filter(
      (m) => m.clientId !== mutation.clientId
    )
    writeStored(SYNC_QUEUE_KEY, [...rest, mutation], this.storage)
    notify()
  }

  async remove(clientId: string): Promise<void> {
    writeStored(
      SYNC_QUEUE_KEY,
      (await this.all()).filter((m) => m.clientId !== clientId),
      this.storage
    )
    notify()
  }
}

let store: QueueStore = new LocalStorageQueueStore()

/** The queue the app uses. */
export const queueStore = (): QueueStore => store

/** For tests: use another store. */
export const setQueueStore = (next: QueueStore): void => {
  store = next
}

/** Adds a mutation to the offline queue. */
export const queueMutation = (
  key: string,
  kind: string,
  payload: unknown
): Promise<QueuedMutation> => enqueue(store, { key, kind, payload })

/** The queued mutation with this key, if any (after last-write-wins there is at most one). */
export const findQueued = async (
  key: string
): Promise<QueuedMutation | undefined> =>
  (await store.all()).find((m) => m.key === key)

/** Drops every queued mutation with this key; returns how many were dropped. */
export const dropQueued = async (key: string): Promise<number> => {
  const matching = (await store.all()).filter((m) => m.key === key)
  for (const m of matching) await store.remove(m.clientId)
  return matching.length
}

/** How many mutations are waiting. */
export const queuedCount = async (): Promise<number> =>
  (await store.all()).length

/** Calls `listener` whenever this tab changes the queue. */
const listeners = new Set<() => void>()

const notify = (): void => listeners.forEach((listener) => listener())

export const subscribeQueue = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const parseIds = (value: unknown): Record<string, string> | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return null
  return Object.values(value).every((v) => typeof v === 'string')
    ? (value as Record<string, string>)
    : null
}

/** Remembers the server id an item made offline got when its add was synced. */
export const rememberServerId = (
  localId: string,
  serverId: string,
  storage: Storage = localStorage
): void =>
  writeStored(
    SYNC_IDS_KEY,
    { ...readStored(SYNC_IDS_KEY, parseIds, {}, storage), [localId]: serverId },
    storage
  )

/** The server id for an id: the mapped one for an item made offline, else the id itself. */
export const serverIdOf = (
  id: string,
  storage: Storage = localStorage
): string =>
  isOfflineId(id)
    ? readStored(SYNC_IDS_KEY, parseIds, {}, storage)[id] ?? id
    : id
