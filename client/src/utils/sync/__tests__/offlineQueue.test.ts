import {
  LocalStorageQueueStore,
  SYNC_IDS_KEY,
  SYNC_QUEUE_KEY,
  dropQueued,
  findQueued,
  isOfflineId,
  newOfflineId,
  parseQueue,
  queueMutation,
  queueStore,
  queuedCount,
  rememberServerId,
  serverIdOf,
  setQueueStore,
  subscribeQueue
} from '../offlineQueue'
import { MemoryQueueStore } from '../syncQueue'
import { syncQueued } from '../syncQueue'

/* B.9 wiring: the offline queue kept in localStorage. */

beforeEach(() => {
  localStorage.clear()
  setQueueStore(new LocalStorageQueueStore())
})

describe('B.9 offline queue in localStorage', () => {
  it('stores, replaces and removes mutations', async () => {
    const store = new LocalStorageQueueStore()
    expect(await store.all()).toEqual([])
    const a = await queueMutation('k1', 'saveRecipe', { n: 1 })
    const b = await queueMutation('k2', 'removeRecipe', { n: 2 })
    expect((await store.all()).map((m) => m.clientId)).toEqual([
      a.clientId,
      b.clientId
    ])
    await store.put({ ...a, payload: { n: 3 } })
    expect((await store.all()).map((m) => m.payload)).toEqual([
      { n: 2 },
      { n: 3 }
    ])
    await store.remove(b.clientId)
    expect(await queuedCount()).toBe(1)
    expect(queueStore()).toBeInstanceOf(LocalStorageQueueStore)
  })

  it('treats unreadable or malformed stored queues as empty', async () => {
    expect(parseQueue('x')).toBeNull()
    expect(parseQueue([1])).toBeNull()
    expect(parseQueue([null])).toBeNull()
    expect(parseQueue([{ clientId: 'a', key: 'k', kind: 'x' }])).toBeNull()
    expect(
      parseQueue([{ clientId: 1, key: 'k', kind: 'x', updatedAt: 1 }])
    ).toBeNull()
    expect(
      parseQueue([{ clientId: 'a', key: 1, kind: 'x', updatedAt: 1 }])
    ).toBeNull()
    expect(
      parseQueue([{ clientId: 'a', key: 'k', kind: 1, updatedAt: 1 }])
    ).toBeNull()
    localStorage.setItem(SYNC_QUEUE_KEY, '{bad')
    expect(await new LocalStorageQueueStore().all()).toEqual([])
  })

  it('finds and drops queued mutations by key', async () => {
    await queueMutation('same', 'a', 1)
    await queueMutation('other', 'b', 2)
    expect((await findQueued('same'))?.kind).toBe('a')
    expect(await findQueued('missing')).toBeUndefined()
    expect(await dropQueued('same')).toBe(1)
    expect(await dropQueued('same')).toBe(0)
    expect(await queuedCount()).toBe(1)
  })

  it('tells listeners when the queue changes, and can use another store', async () => {
    let calls = 0
    const stop = subscribeQueue(() => {
      calls += 1
    })
    await queueMutation('k', 'a', 1)
    expect(calls).toBe(1)
    stop()
    const memory = new MemoryQueueStore()
    setQueueStore(memory)
    await queueMutation('k', 'a', 1)
    expect(await queuedCount()).toBe(1)
    expect(calls).toBe(1)
  })

  it('replays oldest first and keeps what failed', async () => {
    await queueMutation('a', 'x', 1)
    await queueMutation('b', 'x', 2)
    const seen: string[] = []
    const result = await syncQueued(queueStore(), async (m) => {
      seen.push(m.key)
      if (m.key === 'b') throw new Error('down')
    })
    expect(seen).toEqual(['a', 'b'])
    expect(result).toEqual({ sent: 1, superseded: 0, failed: 1 })
    expect(await queuedCount()).toBe(1)
  })

  it('maps local ids to server ids', () => {
    const id = newOfflineId()
    expect(isOfflineId(id)).toBe(true)
    expect(isOfflineId('abc')).toBe(false)
    expect(serverIdOf(id)).toBe(id)
    rememberServerId(id, 'server-1')
    expect(serverIdOf(id)).toBe('server-1')
    expect(serverIdOf('plain')).toBe('plain')
    localStorage.setItem(SYNC_IDS_KEY, '[1]')
    expect(serverIdOf(id)).toBe(id)
    localStorage.setItem(SYNC_IDS_KEY, '{"a": 1}')
    expect(serverIdOf('offline-a')).toBe('offline-a')
    localStorage.setItem(SYNC_IDS_KEY, 'null')
    expect(serverIdOf('offline-a')).toBe('offline-a')
  })
})
