import type { QueueStore, QueuedMutation } from './syncQueue'

/**
 * B.9: the sync queue in IndexedDB, in its own database so the unused legacy
 * `ingre` database (utils/idb) is not touched.
 */

const DB_NAME = 'ingre-sync-queue'
const STORE = 'mutations'

const openDb = (idb: IDBFactory): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = idb.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'clientId' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

/** Queue store backed by IndexedDB. */
export class IdbQueueStore implements QueueStore {
  constructor(private readonly idb: IDBFactory = globalThis.indexedDB) {}

  private async store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    const db = await openDb(this.idb)
    return db.transaction(STORE, mode).objectStore(STORE)
  }

  async all(): Promise<QueuedMutation[]> {
    return done(
      (await this.store('readonly')).getAll() as IDBRequest<QueuedMutation[]>
    )
  }

  async put(mutation: QueuedMutation): Promise<void> {
    await done((await this.store('readwrite')).put(mutation))
  }

  async remove(clientId: string): Promise<void> {
    await done((await this.store('readwrite')).delete(clientId))
  }
}
