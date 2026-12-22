# Installable app and offline (A.11)

Plan: `plans/Ingre_recommendations_feasibility_hobby_MVP_refined_261214.md`, section A.11. Not behind a feature flag: it changes nothing a person sees until they install the app or lose their connection, and it only exists in the production build.

## What it does

- `vite-plugin-pwa` builds a service worker (`sw.js`) and adds a registration script (`registerSW.js`) to `index.html`. Both exist only in `vite build`; `npm start` has no service worker.
- On a first online visit the worker **precaches the app shell**: `index.html`, the JavaScript and CSS, the self-hosted fonts, the icons, and the bundled recipe, ingredient and placeholder pictures (about 3 MB, 183 files). The recipes and ingredient data are inside the JavaScript bundle, and the shopping list is kept on the device, so after that the app runs with no network.
- **Every page address is answered with the app shell** (`navigateFallback: /index.html`), so a deep link such as `/cook/<id>` or `/household` opens offline and the router takes it from there. `/graphql` is never answered with the shell. The API itself still needs a network: signing in, saved recipes, checkout and household lists do not work offline.
- Left out of the precache because they load on demand and are no use offline: the RevenueCat payments chunk, the on-device speech model's runtime, and the 18.6 MB dish index dishIndex.json, which the Dishes page fetches when it opens (`globIgnores` in `client/src/utils/pwa/pwaConfig.ts`). Voice with a downloaded model needs that model downloaded first.
- The manifest is the hand-written `client/public/manifest.json` (name, 192 and 512 px PNG icons, `start_url` and `scope` `/`, standalone). Chrome offers Install from it.

## Cache versioning and updates

- Each precached file has a content hash in the worker, so a release changes only what changed. The cache is named `ingre-<CACHE_VERSION>-precache-<origin>` (`CACHE_VERSION` in `pwaConfig.ts`, now `v1`).
- When a new worker takes over, caches from older worker versions are deleted (`cleanupOutdatedCaches`). To throw everything away at once, bump `CACHE_VERSION`.
- Updates are silent (`registerType: 'autoUpdate'`, `skipWaiting`, `clientsClaim`): the new worker takes over as soon as it has downloaded, and the next page load uses the new files. There is no "new version, reload" prompt (see open questions).

## Checks

- `client/src/utils/pwa/__tests__/pwaConfig.test.ts`: the settings above. `manifest.test.ts`: the manifest is installable and agrees with `index.html`.
- `automation/tests/offline.spec.ts` (Playwright, on the production build from `vite preview`): after one online visit the page is controlled by the worker and a versioned cache exists; with the network switched off the home page loads, a deep link `/cook/anything` gets the shell, a bundled recipe picture loads; and Chrome's own installability check (`Page.getInstallabilityErrors`) reports nothing.
- Lighthouse 12 removed its "PWA" category, so there is no Lighthouse PWA score to run or gate on. The installability check above is what that category's main audit was; see the open questions.

Run: `cd client && npm test -- --testPathPatterns=pwa`; the offline spec runs with the rest of the e2e suite (`npm --prefix automation test`).

## Open questions

- **Lighthouse.** The plan's "Lighthouse PWA checks pass (manual + CI)" can no longer be done as written. Is the Chrome installability check in e2e enough, or should Lighthouse CI run for performance and accessibility budgets (B.x)?
- **Update prompt.** Silent updates can leave an open tab running old JavaScript against new cached files until it reloads. A "reload for the new version" prompt needs a decision on wording and placement.
- **Maskable icon.** The icons are not marked `maskable`; Android may shrink them into a circle with a white ring. The artwork would need a safe zone.
- **Offline writes.** Nothing is queued while offline; sign-in, saves and household changes just fail. That is B.9 / C.8 (offline-first sync), not this item.
- **Cook mode.** It lives in unmerged PR #328. This change is generic: it does not read or depend on its code. Once #328 merges, `/cook/<id>` is covered by the shell and its recipe is bundled; the offline spec can then open a real recipe.
