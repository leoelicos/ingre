import {
  CATALOGUE_TTL_SECONDS,
  MemoryStore,
  catalogueCacheEnabled,
  cachedCatalogueRead,
  forgetCached,
  resetCatalogueCache,
  type CacheStore
} from './catalogueCache'

/* B.2: catalogue reads cached for 5 minutes. The store is mocked like Redis: get, set with a TTL, del. */

const mockRedis = () => {
  const data = new Map<string, string>()
  const store: jest.Mocked<CacheStore> = {
    get: jest.fn(async (key: string) => data.get(key) ?? null),
    set: jest.fn(async (key: string, value: string, _ttl: number) => {
      data.set(key, value)
    }),
    del: jest.fn(async (key: string) => {
      data.delete(key)
    })
  }
  return store
}

describe('catalogue cache (B.2)', () => {
  beforeEach(() => resetCatalogueCache())

  it('caches catalogue reads for 5 minutes', () => {
    expect(CATALOGUE_TTL_SECONDS).toBe(300)
  })

  it('is off unless CATALOGUE_CACHE is on', () => {
    expect(catalogueCacheEnabled({})).toBe(false)
    expect(catalogueCacheEnabled({ CATALOGUE_CACHE: 'off' })).toBe(false)
    expect(catalogueCacheEnabled({ CATALOGUE_CACHE: 'on' })).toBe(true)
  })

  it('loads once, stores the result with the 5 minute TTL, then serves it from the store', async () => {
    const store = mockRedis()
    const load = jest.fn(async () => ({ name: 'Soup' }))
    expect(
      await cachedCatalogueRead('recipe:a', load, { enabled: true, store })
    ).toEqual({ name: 'Soup' })
    expect(
      await cachedCatalogueRead('recipe:a', load, { enabled: true, store })
    ).toEqual({ name: 'Soup' })
    expect(load).toHaveBeenCalledTimes(1)
    expect(store.set).toHaveBeenCalledWith(
      'recipe:a',
      JSON.stringify({ name: 'Soup' }),
      300
    )
  })

  it('does not store a missing result', async () => {
    const store = mockRedis()
    const load = jest.fn(async () => null)
    expect(
      await cachedCatalogueRead('recipe:none', load, { enabled: true, store })
    ).toBeNull()
    expect(store.set).not.toHaveBeenCalled()
  })

  it('goes straight to the loader when disabled', async () => {
    const store = mockRedis()
    const load = jest.fn(async () => ({ name: 'Soup' }))
    await cachedCatalogueRead('recipe:a', load, { enabled: false, store })
    await cachedCatalogueRead('recipe:a', load, { enabled: false, store })
    expect(load).toHaveBeenCalledTimes(2)
    expect(store.get).not.toHaveBeenCalled()
  })

  it('falls back to the loader when the store fails', async () => {
    const store = mockRedis()
    store.get.mockRejectedValue(new Error('redis down'))
    store.set.mockRejectedValue(new Error('redis down'))
    const load = jest.fn(async () => ({ name: 'Soup' }))
    expect(
      await cachedCatalogueRead('recipe:a', load, { enabled: true, store })
    ).toEqual({ name: 'Soup' })
  })

  it('forgets a key, and ignores a failing store', async () => {
    const store = mockRedis()
    const load = jest.fn(async () => ({ name: 'Soup' }))
    await cachedCatalogueRead('recipe:a', load, { enabled: true, store })
    await forgetCached('recipe:a', { enabled: true, store })
    await cachedCatalogueRead('recipe:a', load, { enabled: true, store })
    expect(load).toHaveBeenCalledTimes(2)
    store.del.mockRejectedValue(new Error('redis down'))
    await expect(
      forgetCached('recipe:a', { enabled: true, store })
    ).resolves.toBeUndefined()
    await forgetCached('recipe:a', { enabled: false, store })
    expect(store.del).toHaveBeenCalledTimes(2)
  })

  describe('MemoryStore', () => {
    it('keeps a value until its TTL runs out', async () => {
      let now = 0
      const store = new MemoryStore(() => now)
      await store.set('k', 'v', 300)
      expect(await store.get('k')).toBe('v')
      now = 299_999
      expect(await store.get('k')).toBe('v')
      now = 300_000
      expect(await store.get('k')).toBeNull()
      expect(await store.get('missing')).toBeNull()
    })

    it('deletes a value', async () => {
      const store = new MemoryStore()
      await store.set('k', 'v', 300)
      await store.del('k')
      expect(await store.get('k')).toBeNull()
    })
  })
})
