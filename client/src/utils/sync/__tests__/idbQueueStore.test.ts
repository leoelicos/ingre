import { IdbQueueStore } from '../idbQueueStore'
import type { QueuedMutation } from '../syncQueue'

/* B.9: the queue is kept in IndexedDB. A small in-memory fake stands in for IndexedDB. */

type Handler = (() => void) | null

const fakeIndexedDb = () => {
  const data = new Map<string, QueuedMutation>()
  let created = false
  let failing = false
  const later = (fn: () => void) => setTimeout(fn, 0)
  const request = <T>(result: () => T) => {
    const req = {
      result: undefined as unknown as T,
      error: null as Error | null,
      onsuccess: null as Handler,
      onerror: null as Handler
    }
    later(() => {
      if (failing) {
        req.error = new Error('quota')
        req.onerror?.()
        return
      }
      req.result = result()
      req.onsuccess?.()
    })
    return req
  }
  const store = {
    getAll: () => request(() => [...data.values()]),
    put: (m: QueuedMutation) => request(() => data.set(m.clientId, m)),
    delete: (id: string) => request(() => data.delete(id))
  }
  const db = {
    createObjectStore: jest.fn(() => {
      created = true
    }),
    transaction: jest.fn(() => ({ objectStore: () => store }))
  }
  const open = jest.fn(() => {
    const req = {
      result: db,
      error: null as Error | null,
      onupgradeneeded: null as Handler,
      onsuccess: null as Handler,
      onerror: null as Handler
    }
    later(() => {
      if (!created) req.onupgradeneeded?.()
      req.onsuccess?.()
    })
    return req
  })
  return {
    idb: { open } as unknown as IDBFactory,
    db,
    open,
    failRequests: () => {
      failing = true
    }
  }
}

const m = (clientId: string): QueuedMutation => ({
  clientId,
  key: 'k',
  kind: 'tick',
  payload: null,
  updatedAt: 1
})

describe('IdbQueueStore (B.9)', () => {
  it('creates its store on first open, then puts, lists and removes mutations', async () => {
    const fake = fakeIndexedDb()
    const store = new IdbQueueStore(fake.idb)
    await store.put(m('a'))
    await store.put(m('b'))
    expect(fake.db.createObjectStore).toHaveBeenCalledTimes(1)
    expect(fake.db.createObjectStore).toHaveBeenCalledWith('mutations', {
      keyPath: 'clientId'
    })
    expect(fake.open).toHaveBeenCalledWith('ingre-sync-queue', 1)
    expect((await store.all()).map((x) => x.clientId)).toEqual(['a', 'b'])
    await store.remove('a')
    expect((await store.all()).map((x) => x.clientId)).toEqual(['b'])
  })

  it('rejects when opening the database fails', async () => {
    const idb = {
      open: () => {
        const req = {
          error: new Error('blocked'),
          onupgradeneeded: null as Handler,
          onsuccess: null as Handler,
          onerror: null as Handler
        }
        setTimeout(() => req.onerror?.(), 0)
        return req
      }
    } as unknown as IDBFactory
    await expect(new IdbQueueStore(idb).all()).rejects.toThrow('blocked')
  })

  it('rejects when a request fails', async () => {
    const fake = fakeIndexedDb()
    fake.failRequests()
    await expect(new IdbQueueStore(fake.idb).remove('a')).rejects.toThrow(
      'quota'
    )
  })

  it('uses the browser IndexedDB by default', async () => {
    const fake = fakeIndexedDb()
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      value: fake.idb
    })
    const store = new IdbQueueStore()
    await store.put(m('a'))
    expect((await store.all()).map((x) => x.clientId)).toEqual(['a'])
  })
})
