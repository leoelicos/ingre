import {
  ApolloClient,
  ApolloLink,
  InMemoryCache,
  Observable
} from '@apollo/client'
import type { FetchResult, Operation } from '@apollo/client'
import {
  LocalStorageQueueStore,
  SYNC_IDS_KEY,
  queueMutation,
  queueStore,
  rememberServerId,
  setQueueStore
} from '../offlineQueue'
import { replayQueue, sendQueued } from '../offlineReplay'
import type { QueuedMutation } from '../syncQueue'

/* B.9 wiring: replaying the offline queue against the GraphQL mutations. */

interface Seen {
  name: string
  variables: Record<string, unknown>
}

/** A client whose link answers each mutation from `answer`, recording what was sent. */
const clientWith = (
  answer: (op: Operation) => FetchResult | Error
): { client: ApolloClient<unknown>; seen: Seen[] } => {
  const seen: Seen[] = []
  const link = new ApolloLink(
    (op) =>
      new Observable<FetchResult>((observer) => {
        seen.push({ name: op.operationName, variables: op.variables })
        const result = answer(op)
        if (result instanceof Error) observer.error(result)
        else {
          observer.next(result)
          observer.complete()
        }
      })
  )
  return {
    client: new ApolloClient({ link, cache: new InMemoryCache() }),
    seen
  }
}

const input = {
  name: 'Dahl',
  portions: 2,
  picture_url: '/dahl.png',
  ingredients: [],
  customisations: {},
  libraryId: 'dahl'
}

const ok = (op: Operation): FetchResult => {
  switch (op.operationName) {
    case 'SaveRecipe':
      return {
        data: {
          saveRecipe: {
            __typename: 'Recipe',
            _id: 'r-new',
            name: 'Dahl',
            portions: 2,
            ingredients: [],
            picture_url: '/dahl.png',
            libraryId: 'dahl',
            instructions: null,
            customisations: []
          }
        }
      }
    case 'AddMealPlanEntry':
      return {
        data: {
          addMealPlanEntry: {
            __typename: 'MealPlanEntry',
            _id: 'p-new',
            day: '2026-12-15',
            libraryId: 'dahl'
          }
        }
      }
    case 'AddHouseholdItem':
      return {
        data: {
          addHouseholdItem: {
            __typename: 'HouseholdItem',
            _id: 'h-new',
            name: 'Milk',
            ingredientId: null,
            checked: false
          }
        }
      }
    case 'SetHouseholdItemChecked':
      return {
        data: {
          setHouseholdItemChecked: {
            __typename: 'HouseholdItem',
            _id: 'h-new',
            name: 'Milk',
            ingredientId: null,
            checked: true
          }
        }
      }
    case 'MoveMealPlanEntry':
      return {
        data: {
          moveMealPlanEntry: {
            __typename: 'MealPlanEntry',
            _id: 'p1',
            day: '2026-12-16',
            libraryId: 'dahl'
          }
        }
      }
    default:
      return { data: { [op.operationName]: true } }
  }
}

const mutation = (
  kind: string,
  payload: unknown,
  key = kind
): QueuedMutation => ({
  clientId: kind + key,
  key,
  kind,
  payload,
  updatedAt: 1
})

beforeEach(() => {
  localStorage.clear()
  setQueueStore(new LocalStorageQueueStore())
})

describe('B.9 replaying queued mutations', () => {
  it('sends every kind, oldest first, and remembers server ids for local ones', async () => {
    await queueMutation('saved:dahl', 'saveRecipe', {
      input,
      localId: 'offline-s'
    })
    await queueMutation('plan-add:offline-p', 'addMealPlanEntry', {
      day: '2026-12-15',
      libraryId: 'dahl',
      localId: 'offline-p'
    })
    await queueMutation('plan:offline-p', 'moveMealPlanEntry', {
      id: 'offline-p',
      day: '2026-12-16'
    })
    await queueMutation('household-add:offline-h', 'addHouseholdItem', {
      name: 'Milk',
      ingredientId: 'milk',
      localId: 'offline-h',
      checked: true
    })
    await queueMutation('household:h2', 'setHouseholdItemChecked', {
      itemId: 'h2',
      checked: false
    })
    await queueMutation('household:h3', 'removeHouseholdItem', { itemId: 'h3' })
    await queueMutation('plan:p9', 'removeMealPlanEntry', { id: 'p9' })
    rememberServerId('offline-r', 'r-old')
    await queueMutation('saved-remove:r-old', 'removeRecipe', {
      recipeId: 'offline-r'
    })
    const { client, seen } = clientWith(ok)
    const result = await replayQueue(client)
    expect(result).toEqual({ sent: 8, superseded: 0, failed: 0 })
    expect(seen.map((s) => s.name)).toEqual([
      'SaveRecipe',
      'AddMealPlanEntry',
      'MoveMealPlanEntry',
      'AddHouseholdItem',
      'SetHouseholdItemChecked',
      'SetHouseholdItemChecked',
      'RemoveHouseholdItem',
      'RemoveMealPlanEntry',
      'RemoveRecipe'
    ])
    expect(seen[2]?.variables).toEqual({ id: 'p-new', day: '2026-12-16' })
    expect(seen[3]?.variables).toEqual({ name: 'Milk', ingredientId: 'milk' })
    expect(seen[8]?.variables).toEqual({ recipeId: 'r-old' })
    expect(await queueStore().all()).toEqual([])
    const ids = JSON.parse(localStorage.getItem(SYNC_IDS_KEY) ?? '{}')
    expect(ids).toEqual({
      'offline-r': 'r-old',
      'offline-s': 'r-new',
      'offline-p': 'p-new',
      'offline-h': 'h-new'
    })
  })

  it('sends a household add without an ingredient id, and unchecked, as it is', async () => {
    const { client, seen } = clientWith(ok)
    await sendQueued(
      client,
      mutation('addHouseholdItem', {
        name: 'Eggs',
        ingredientId: null,
        localId: 'offline-e',
        checked: false
      })
    )
    expect(seen.map((s) => s.name)).toEqual(['AddHouseholdItem'])
    expect(seen[0]?.variables).toEqual({ name: 'Eggs', ingredientId: null })
  })

  it('stops at the first failure and keeps that change and the later ones', async () => {
    await queueMutation('a', 'removeRecipe', { recipeId: 'a' })
    await queueMutation('b', 'removeMealPlanEntry', { id: 'b' })
    const { client, seen } = clientWith((op) =>
      op.operationName === 'RemoveRecipe' ? new Error('down') : ok(op)
    )
    expect(await replayQueue(client)).toEqual({
      sent: 0,
      superseded: 0,
      failed: 1
    })
    expect(seen).toHaveLength(1)
    expect(await queueStore().all()).toHaveLength(2)
  })

  it('joins a replay that is already running', async () => {
    await queueMutation('a', 'removeRecipe', { recipeId: 'a' })
    const { client, seen } = clientWith(ok)
    const [first, second] = await Promise.all([
      replayQueue(client),
      replayQueue(client)
    ])
    expect(first).toBe(second)
    expect(seen).toHaveLength(1)
  })

  it('keeps changes it cannot read or does not know', async () => {
    const { client } = clientWith(ok)
    await expect(
      sendQueued(client, mutation('removeRecipe', null))
    ).rejects.toThrow('bad payload')
    await expect(
      sendQueued(client, mutation('removeRecipe', { recipeId: 3 }))
    ).rejects.toThrow('bad payload field')
    await expect(sendQueued(client, mutation('mystery', {}))).rejects.toThrow(
      'unknown mutation'
    )
    await queueMutation('bad', 'mystery', {})
    expect((await replayQueue(client)).failed).toBe(1)
    expect(await queueStore().all()).toHaveLength(1)
  })

  it('copes with answers that carry no data', async () => {
    const { client } = clientWith(() => ({ data: null }))
    await sendQueued(
      client,
      mutation('saveRecipe', { input, localId: 'offline-n' })
    )
    await sendQueued(
      client,
      mutation('addMealPlanEntry', {
        day: 'd',
        libraryId: 'l',
        localId: 'offline-m'
      })
    )
    await sendQueued(
      client,
      mutation('addHouseholdItem', {
        name: 'n',
        ingredientId: null,
        localId: 'offline-o',
        checked: true
      })
    )
    expect(localStorage.getItem(SYNC_IDS_KEY)).toBeNull()
  })
})

describe('B.9 replay refetch', () => {
  it('still finishes when reading the lists back fails', async () => {
    await queueMutation('a', 'removeRecipe', { recipeId: 'a' })
    const { client } = clientWith(ok)
    Object.assign(client, {
      refetchQueries: () => Promise.reject(new Error('offline'))
    })
    expect((await replayQueue(client)).sent).toBe(1)
  })
})
