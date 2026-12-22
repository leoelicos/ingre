import {
  MemoryQueueStore,
  enqueue,
  lastWriteWins,
  newClientId,
  syncQueued
} from '../syncQueue'
import type { QueuedMutation } from '../syncQueue'

/* B.9: offline mutations queued with client ids, synced on reconnect, last write wins. */

const mutation = (
  over: Partial<QueuedMutation> & Pick<QueuedMutation, 'clientId'>
): QueuedMutation => ({
  key: 'item-1',
  kind: 'tick',
  payload: {},
  updatedAt: 1,
  ...over
})

describe('sync queue (B.9)', () => {
  it('makes a different client id each time', () => {
    const a = newClientId()
    expect(a).toMatch(/^[0-9a-f-]{36}$/)
    expect(newClientId()).not.toBe(a)
  })

  it('queues a mutation with a client id and the time it was made', async () => {
    const store = new MemoryQueueStore()
    const queued = await enqueue(
      store,
      { key: 'item-1', kind: 'tick', payload: { ticked: true } },
      { now: () => 5, clientId: () => 'c1' }
    )
    expect(queued).toEqual({
      clientId: 'c1',
      key: 'item-1',
      kind: 'tick',
      payload: { ticked: true },
      updatedAt: 5
    })
    expect(await store.all()).toEqual([queued])
  })

  it('uses the clock and a random id by default', async () => {
    const store = new MemoryQueueStore()
    const queued = await enqueue(store, {
      key: 'k',
      kind: 'add',
      payload: null
    })
    expect(queued.clientId).toMatch(/^[0-9a-f-]{36}$/)
    expect(queued.updatedAt).toBeGreaterThan(0)
  })

  it('last write wins: for one key only the newest queued mutation is kept', () => {
    const older = mutation({ clientId: 'a', updatedAt: 1 })
    const newer = mutation({ clientId: 'b', updatedAt: 3 })
    const other = mutation({ clientId: 'c', key: 'item-2', updatedAt: 2 })
    expect(lastWriteWins([newer, other, older])).toEqual([other, newer])
  })

  it('last write wins: a tie keeps the one queued later', () => {
    const first = mutation({ clientId: 'a', updatedAt: 2 })
    const second = mutation({ clientId: 'b', updatedAt: 2 })
    expect(lastWriteWins([first, second])).toEqual([second])
  })

  it('syncs the winners oldest first, sends their client ids, and empties the queue', async () => {
    const store = new MemoryQueueStore()
    await store.put(mutation({ clientId: 'a', updatedAt: 1 }))
    await store.put(mutation({ clientId: 'b', updatedAt: 3 }))
    await store.put(mutation({ clientId: 'c', key: 'item-2', updatedAt: 2 }))
    const sent: string[] = []
    const result = await syncQueued(store, async (m) => {
      sent.push(m.clientId)
    })
    expect(sent).toEqual(['c', 'b'])
    expect(result).toEqual({ sent: 2, superseded: 1, failed: 0 })
    expect(await store.all()).toEqual([])
  })

  it('keeps a mutation that fails to send, and the ones after it, for the next reconnect', async () => {
    const store = new MemoryQueueStore()
    await store.put(mutation({ clientId: 'a', key: 'item-1', updatedAt: 1 }))
    await store.put(mutation({ clientId: 'b', key: 'item-2', updatedAt: 2 }))
    const result = await syncQueued(store, async (m) => {
      if (m.clientId === 'a') throw new Error('offline')
    })
    expect(result).toEqual({ sent: 0, superseded: 0, failed: 1 })
    expect((await store.all()).map((m) => m.clientId)).toEqual(['a', 'b'])
  })

  it('does nothing with an empty queue', async () => {
    const send = jest.fn()
    expect(await syncQueued(new MemoryQueueStore(), send)).toEqual({
      sent: 0,
      superseded: 0,
      failed: 0
    })
    expect(send).not.toHaveBeenCalled()
  })
})

describe('last write wins across keys made at the same time (B.9)', () => {
  it('keeps the queue order when two keys were changed at the same time', () => {
    const first = mutation({ clientId: 'a', key: 'item-1', updatedAt: 4 })
    const second = mutation({ clientId: 'b', key: 'item-2', updatedAt: 4 })
    expect(lastWriteWins([first, second])).toEqual([first, second])
  })
})
