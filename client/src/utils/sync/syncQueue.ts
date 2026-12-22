/**
 * B.9: offline-first sync queue. Mutations made offline are queued with a client id
 * and the time they were made. On reconnect the queue is synced oldest first, and
 * when several queued mutations touch the same key, the last write wins.
 * The IndexedDB store is in ./idbQueueStore.ts.
 */

export interface QueuedMutation {
  /** Made on this device, so a resent mutation can be recognised by the server. */
  readonly clientId: string
  /** What the mutation changes, e.g. one list item; newer writes to the same key win. */
  readonly key: string
  readonly kind: string
  readonly payload: unknown
  /** Milliseconds since the epoch, when the mutation was made. */
  readonly updatedAt: number
}

export interface QueueStore {
  all(): Promise<QueuedMutation[]>
  put(mutation: QueuedMutation): Promise<void>
  remove(clientId: string): Promise<void>
}

/** In-memory store, for tests and when IndexedDB is not available. */
export class MemoryQueueStore implements QueueStore {
  private readonly items = new Map<string, QueuedMutation>()

  async all(): Promise<QueuedMutation[]> {
    return [...this.items.values()]
  }

  async put(mutation: QueuedMutation): Promise<void> {
    this.items.set(mutation.clientId, mutation)
  }

  async remove(clientId: string): Promise<void> {
    this.items.delete(clientId)
  }
}

export const newClientId = (): string => crypto.randomUUID()

interface EnqueueOptions {
  readonly now?: () => number
  readonly clientId?: () => string
}

/** Adds a mutation to the queue and returns it. */
export const enqueue = async (
  store: QueueStore,
  mutation: Pick<QueuedMutation, 'key' | 'kind' | 'payload'>,
  { now = Date.now, clientId = newClientId }: EnqueueOptions = {}
): Promise<QueuedMutation> => {
  const queued: QueuedMutation = {
    clientId: clientId(),
    key: mutation.key,
    kind: mutation.kind,
    payload: mutation.payload,
    updatedAt: now()
  }
  await store.put(queued)
  return queued
}

/**
 * Last write wins: keeps only the newest mutation for each key (on a tie, the one
 * later in the queue), in the order the kept mutations were made.
 */
export const lastWriteWins = (
  queue: readonly QueuedMutation[]
): QueuedMutation[] => {
  const winners = new Map<string, { mutation: QueuedMutation; index: number }>()
  queue.forEach((mutation, index) => {
    const current = winners.get(mutation.key)
    if (
      current === undefined ||
      mutation.updatedAt >= current.mutation.updatedAt
    )
      winners.set(mutation.key, { mutation, index })
  })
  return [...winners.values()]
    .sort(
      (a, b) => a.mutation.updatedAt - b.mutation.updatedAt || a.index - b.index
    )
    .map(({ mutation }) => mutation)
}

export interface SyncResult {
  readonly sent: number
  readonly superseded: number
  readonly failed: number
}

/**
 * Sends the queued mutations, oldest first, after dropping superseded ones.
 * Stops at the first failure; what was not sent stays queued for next time.
 */
export const syncQueued = async (
  store: QueueStore,
  send: (mutation: QueuedMutation) => Promise<void>
): Promise<SyncResult> => {
  const queue = await store.all()
  const winners = lastWriteWins(queue)
  const winnerIds = new Set(winners.map((m) => m.clientId))
  let superseded = 0
  for (const mutation of queue)
    if (!winnerIds.has(mutation.clientId)) {
      await store.remove(mutation.clientId)
      superseded += 1
    }
  let sent = 0
  for (const mutation of winners) {
    try {
      await send(mutation)
    } catch {
      return { sent, superseded, failed: 1 }
    }
    await store.remove(mutation.clientId)
    sent += 1
  }
  return { sent, superseded, failed: 0 }
}
