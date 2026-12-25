# Offline sync queue (B.9)

Plan: `plans/Ingre_recommendations_feasibility_hobby_MVP_refined_261214.md`, section B.9.

## What exists

- `client/src/utils/sync/syncQueue.ts`: the sync engine.
  - `enqueue(store, { key, kind, payload })` adds a mutation with a **client id** (`crypto.randomUUID()`) and the time it was made (`updatedAt`).
  - `lastWriteWins(queue)` keeps only the newest queued mutation for each `key`. On a tie, the one queued later wins. The kept mutations stay in time order.
  - `syncQueued(store, send)` drops the superseded mutations, then sends the rest oldest first. It stops at the first failure, and anything not sent stays queued for the next reconnect.
- `client/src/utils/sync/idbQueueStore.ts`: the queue in **IndexedDB**, in its own database `ingre-sync-queue` (store `mutations`, keyed by `clientId`).
- `MemoryQueueStore`: an in-memory store for tests.
- Flag: `offlinesync` (turned on in Profile, under Settings, Features). Off by default; while it is off nothing is queued and no status is shown.

## Conflict strategy

- **Last write wins, by client time.** Each mutation carries `updatedAt` from the device clock. Among queued mutations for the same key, only the latest is sent, so earlier offline edits to the same item are not replayed.
- **Client ids.** Every mutation has its own id, made on the device. A server that stores these ids can ignore a mutation it has already applied, so a retry after a dropped connection does not apply it twice. No server support for this exists yet.
- **Not decided:** how a queued write compares with a change made on another device while this one was offline. The narrowest reading is that the queued write is sent as-is and the server applies it in arrival order.

## Wired in (B.9)

- The queue the app uses is kept in **localStorage** (`ingre.syncQueue`), through `LocalStorageQueueStore` in `client/src/utils/sync/offlineQueue.ts`, so it survives a reload. The IndexedDB store is still there and tested.
- With the flag on, these changes wait in the queue when the browser is offline, or when sending fails because the server could not be reached: saving and unsaving a recipe (hearts and recipe import), adding, moving and removing meal plan entries while signed in, and adding, ticking and removing household list items. Each shows on screen straight away under a local `offline-` id.
- Editing or removing an item that was itself added offline changes or drops the queued add, so only the final state is sent.
- `OfflineSyncStatus` (loaded only with the flag) shows "X changes waiting to sync — will sync when back online" with a **Sync now** button. It replays the queue on mount when online, on the `online` event, and on Sync now. Changes that were sent are removed; a failed one and the ones after it stay queued, and the status says they could not sync.
- When an add is synced, the server id is remembered (`ingre.syncIds`), so later queued changes to that item use it. The saved, household and meal plan lists are read back after a replay.
- The shopping list, extras and pantry are kept on the device already, so they need no queue.

## Not done yet

- No server endpoint accepts client ids, so a resent add could be applied twice if the first send reached the server but its answer was lost.
