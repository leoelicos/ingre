import { CACHE_VERSION, pwaOptions } from '../pwaConfig'

/* A.11: the service worker's settings. The real offline behaviour is in automation/tests/offline.spec.ts. */

const workbox = () => {
  const value = pwaOptions.workbox
  if (value === undefined) throw new Error('no workbox options')
  return value
}

describe('PWA options (A.11)', () => {
  it('registers the service worker by itself and updates it quietly', () => {
    expect(pwaOptions.registerType).toBe('autoUpdate')
    expect(pwaOptions.injectRegister).toBe('auto')
  })

  it('keeps the hand-written manifest the page already links', () => {
    expect(pwaOptions.manifest).toBe(false)
    expect(pwaOptions.includeAssets).toContain('manifest.json')
  })

  it('versions the cache, and drops old versions when a new worker takes over', () => {
    expect(CACHE_VERSION).toMatch(/^v\d+$/)
    expect(workbox().cacheId).toBe(`ingre-${CACHE_VERSION}`)
    expect(workbox().cleanupOutdatedCaches).toBe(true)
    expect(workbox().skipWaiting).toBe(true)
    expect(workbox().clientsClaim).toBe(true)
  })

  it('precaches the app shell and the bundled recipe and ingredient pictures', () => {
    const patterns = workbox().globPatterns ?? []
    for (const file of [
      'index.html',
      'assets/app.js',
      'assets/app.css',
      'recipes/dahl.svg',
      'ingredients/rice.svg',
      'images/ingre-icon-192.png',
      'manifest.json'
    ]) {
      const ext = file.split('.').pop()
      expect(patterns.join(' ')).toContain(ext)
    }
  })

  it('answers any page address with the app shell, so /cook/* works offline, but never the API', () => {
    expect(workbox().navigateFallback).toBe('/index.html')
    const denied = workbox().navigateFallbackDenylist ?? []
    const blocked = (path: string) => denied.some((rule) => rule.test(path))
    expect(blocked('/graphql')).toBe(true)
    expect(blocked('/cook/dahl')).toBe(false)
    expect(blocked('/household')).toBe(false)
    expect(blocked('/')).toBe(false)
  })

  it('leaves out the chunks that only work online', () => {
    expect(workbox().globIgnores).toEqual([
      '**/Purchases.es-*.js',
      '**/transformers.web-*.js',
      '**/dishIndex.json',
      '**/dishStories/*.json'
    ])
  })

  it('does not hold on to the speech model runtime', () => {
    expect(workbox().maximumFileSizeToCacheInBytes).toBeLessThanOrEqual(
      3 * 1024 * 1024
    )
  })

  it('is not on in development', () => {
    expect(pwaOptions.devOptions?.enabled).toBe(false)
  })
})
