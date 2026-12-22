/**
 * B.2: a small cache wrapper for catalogue reads, kept for 5 minutes.
 *
 * No Redis or Upstash is used: the default store is in memory, in this server process.
 * The store follows the Redis-style shape (get, set with a TTL in seconds, del), so a
 * Redis client could be plugged in later. Off unless CATALOGUE_CACHE=on.
 */

export const CATALOGUE_TTL_SECONDS = 300

export interface CacheStore {
  get(key: string): Promise<string | null>
  set(key: string, value: string, ttlSeconds: number): Promise<void>
  del(key: string): Promise<void>
}

interface Entry {
  readonly value: string
  readonly expiresAt: number
}

/** In-memory store with per-key expiry. */
export class MemoryStore implements CacheStore {
  private readonly entries = new Map<string, Entry>()

  constructor(private readonly now: () => number = Date.now) {}

  async get(key: string): Promise<string | null> {
    const entry = this.entries.get(key)
    if (entry === undefined) return null
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key)
      return null
    }
    return entry.value
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    this.entries.set(key, { value, expiresAt: this.now() + ttlSeconds * 1000 })
  }

  async del(key: string): Promise<void> {
    this.entries.delete(key)
  }
}

export const catalogueCacheEnabled = (
  env: Record<string, string | undefined> = process.env
): boolean => env['CATALOGUE_CACHE'] === 'on'

let defaultStore: CacheStore = new MemoryStore()

/** For tests: a fresh in-memory store. */
export const resetCatalogueCache = (): void => {
  defaultStore = new MemoryStore()
}

interface Options {
  readonly enabled?: boolean
  readonly store?: CacheStore
}

/**
 * Returns the cached value for `key`, or loads it and caches it for 5 minutes.
 * A null result (not found) is not cached. A store error falls back to the loader.
 */
export const cachedCatalogueRead = async <T>(
  key: string,
  load: () => Promise<T | null>,
  { enabled = catalogueCacheEnabled(), store = defaultStore }: Options = {}
): Promise<T | null> => {
  if (!enabled) return load()
  try {
    const hit = await store.get(key)
    if (hit !== null) return JSON.parse(hit) as T
  } catch {
    return load()
  }
  const value = await load()
  if (value !== null) {
    try {
      await store.set(key, JSON.stringify(value), CATALOGUE_TTL_SECONDS)
    } catch {
      // the value is still returned; it is just not cached
    }
  }
  return value
}

/** Drops a key, for example after the recipe is deleted. A store error is ignored. */
export const forgetCached = async (
  key: string,
  { enabled = catalogueCacheEnabled(), store = defaultStore }: Options = {}
): Promise<void> => {
  if (!enabled) return
  try {
    await store.del(key)
  } catch {
    // the entry expires on its own within 5 minutes
  }
}

export const recipeCacheKey = (publicId: string, userId?: string): string =>
  userId ? `recipe:${userId}:${publicId}` : `recipe:${publicId}`
