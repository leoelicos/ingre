/*
 * A.11 Progressive Web App: vite-plugin-pwa settings, read by vite.config.mts.
 *
 * The worker precaches the built app shell (html, js, css, fonts) and the bundled pictures. The
 * recipes and ingredients themselves are in the JS bundle, and the shopping list lives on the
 * device, so the whole app runs with no network. Every page address (/, /cook/<id>, ...) is
 * answered with the shell, which is what lets a deep link open offline.
 */
import type { VitePWAOptions } from 'vite-plugin-pwa'

/**
 * Names the cache. Bump it to throw every old cache away at once; a normal release needs no bump,
 * because each precached file carries its own content hash and stale ones are cleaned up.
 */
export const CACHE_VERSION = 'v1'

export const pwaOptions: Partial<VitePWAOptions> = {
  /* a new worker takes over as soon as it is ready; no prompt to build for the MVP */
  registerType: 'autoUpdate',
  /* the plugin adds the registration script to index.html: production builds only */
  injectRegister: 'auto',
  /* the manifest is public/manifest.json, linked from index.html (and tested) */
  manifest: false,
  includeAssets: ['manifest.json'],
  devOptions: { enabled: false },
  workbox: {
    cacheId: `ingre-${CACHE_VERSION}`,
    cleanupOutdatedCaches: true,
    skipWaiting: true,
    clientsClaim: true,
    globPatterns: ['**/*.{html,js,css,svg,png,webp,woff,woff2,json}'],
    /* loaded on demand and useless offline (payments, the speech model): not worth every first visit's data */
    /* the dish index (18.6 MB) loads on demand from the Dishes page; too big to precache on every first visit */
    globIgnores: [
      '**/Purchases.es-*.js',
      '**/transformers.web-*.js',
      '**/dishIndex.json',
      /* the dish story shards load on demand when a recipe or dish is opened */
      '**/dishStories/*.json'
    ],
    maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
    navigateFallback: '/index.html',
    /* the API is never answered with the shell */
    navigateFallbackDenylist: [/^\/graphql/]
  }
}
