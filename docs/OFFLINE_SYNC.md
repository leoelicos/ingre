# Offline sync queue (B.9)

Plan: `plans/Ingre_recommendations_feasibility_hobby_MVP_refined_261214.md`, section B.9.

## What exists

- `client/src/utils/sync/syncQueue.ts`: the sync engine.
  - `enqueue(store, { key, kind, payload })` adds a mutation with a **client id** (`crypto.randomUUID()`) and the time it was made (`updatedAt`).
  - `lastWriteWins(queue)` keeps only the newest queued mutation for each `key`. On a tie, the one queued later wins. The kept mutations stay in time order.
  - `syncQueued(store, send)` drops the superseded mutations, then sends the rest oldest first. It stops at the first failure, and anything not sent stays queued for the next reconnect.
- `client/src/utils/sync/idbQueueStore.ts`: the queue in **IndexedDB**, in its own database `ingre-sync-queue` (store `mutations`, keyed by `clientId`).
- `MemoryQueueStore`: an in-memory store for tests.
- Flag: `offlinesync` (`?flags=offlinesync`). Nothing reads it yet, because no screen uses the queue yet.

## Conflict strategy

- **Last write wins, by client time.** Each mutation carries `updatedAt` from the device clock. Among queued mutations for the same key, only the latest is sent, so earlier offline edits to the same item are not replayed.
- **Client ids.** Every mutation has its own id, made on the device. A server that stores these ids can ignore a mutation it has already applied, so a retry after a dropped connection does not apply it twice. No server support for this exists yet.
- **Not decided:** how a queued write compares with a change made on another device while this one was offline. The narrowest reading is that the queued write is sent as-is and the server applies it in arrival order.

## Not done yet

- No screen queues its mutations, and nothing calls `syncQueued` on the `online` event yet.
- No server endpoint accepts client ids.
