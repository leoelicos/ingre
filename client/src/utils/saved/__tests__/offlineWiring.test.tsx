import { InMemoryCache } from '@apollo/client'
import { MockedProvider } from '@apollo/client/testing'
import type { MockedResponse } from '@apollo/client/testing'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import {
  removeMock,
  saveFails,
  saveMock,
  savedQuery,
  savedRecipe
} from '../../../test/savedMocks'
import { recipeById } from '../../../test/library'
import { newCopy, saveInput } from '../../balance/copies'
import { catalogue } from '../../library/recipeLibrary'
import { FLAGS_KEY } from '../../flags/flags'
import {
  ADD_HOUSEHOLD_ITEM,
  REMOVE_HOUSEHOLD_ITEM,
  SET_HOUSEHOLD_ITEM_CHECKED,
  ADD_MEAL_PLAN_ENTRY,
  MOVE_MEAL_PLAN_ENTRY,
  REMOVE_MEAL_PLAN_ENTRY
} from '../../../lib/apollo/graphQL/mutations'
import {
  GET_HOUSEHOLD,
  GET_HOUSEHOLD_ITEMS,
  GET_MEAL_PLAN
} from '../../../lib/apollo/graphQL/queries'
import { HOUSEHOLD_TYPE_POLICIES } from '../../household/householdCache'
import { useHousehold } from '../../household/useHousehold'
import { usePlanner } from '../../planner/usePlanner'
import {
  LocalStorageQueueStore,
  queueStore,
  setQueueStore
} from '../../sync/offlineQueue'
import { useSaved } from '../useSaved'

/* B.9 wiring: saved recipes, the meal plan and the household list wait in the offline queue. */

const setOnline = (online: boolean) =>
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    value: online
  })
const flagOn = () =>
  localStorage.setItem(FLAGS_KEY, JSON.stringify(['offlinesync']))

const dahl = recipeById('dahl')
const input = saveInput(dahl, newCopy('dahl'), catalogue)

const wrapper =
  (mocks: readonly MockedResponse[], household = false) =>
  ({ children }: { children: ReactNode }) =>
    household ? (
      <MockedProvider
        mocks={mocks}
        cache={new InMemoryCache({ typePolicies: HOUSEHOLD_TYPE_POLICIES })}
      >
        {children}
      </MockedProvider>
    ) : (
      <MockedProvider mocks={mocks}>{children}</MockedProvider>
    )

const queued = async () =>
  (await queueStore().all()).map((m) => [m.key, m.kind, m.payload])

beforeEach(() => {
  localStorage.clear()
  setQueueStore(new LocalStorageQueueStore())
  setOnline(true)
})
afterEach(() => setOnline(true))

describe('B.9 saved recipes offline', () => {
  it('flag off + offline: saving still goes to the server and nothing is queued', async () => {
    setOnline(false)
    const seen: unknown[] = []
    const { result } = renderHook(() => useSaved(true), {
      wrapper: wrapper([savedQuery(), saveMock('dahl', seen as never)])
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    act(() => result.current.toggle('dahl', input))
    await waitFor(() => expect(seen).toHaveLength(1))
    expect(await queued()).toEqual([])
  })

  it('flag on + offline: saving and unsaving wait in the queue and show at once', async () => {
    flagOn()
    const { result } = renderHook(() => useSaved(true), {
      wrapper: wrapper([savedQuery([savedRecipe('rice', 'r1')])])
    })
    await waitFor(() => expect(result.current.ids.has('rice')).toBe(true))
    setOnline(false)
    act(() => result.current.toggle('dahl', input))
    await waitFor(() => expect(result.current.ids.has('dahl')).toBe(true))
    expect((await queued()).map((q) => q[1])).toEqual(['saveRecipe'])
    // unsaving the recipe saved offline drops the queued save
    act(() => result.current.toggle('dahl', input))
    await waitFor(() => expect(result.current.ids.has('dahl')).toBe(false))
    expect(await queued()).toEqual([])
    // unsaving a recipe saved on the server queues the removal
    act(() => result.current.toggle('rice', input))
    await waitFor(() => expect(result.current.ids.has('rice')).toBe(false))
    expect(await queued()).toEqual([
      ['saved-remove:r1', 'removeRecipe', { recipeId: 'r1' }]
    ])
  })

  it('flag on + online: a save or unsave that fails to reach the server is queued', async () => {
    flagOn()
    const saving = renderHook(() => useSaved(true), {
      wrapper: wrapper([savedQuery(), saveFails()])
    })
    await waitFor(() => expect(saving.result.current.loading).toBe(false))
    act(() => saving.result.current.toggle('dahl', input))
    await waitFor(() =>
      expect(saving.result.current.ids.has('dahl')).toBe(true)
    )
    expect((await queued()).map((q) => q[1])).toEqual(['saveRecipe'])
    localStorage.removeItem('ingre.syncQueue')
    const removing = renderHook(() => useSaved(true), {
      wrapper: wrapper([
        savedQuery([savedRecipe('dahl', 'a')]),
        removeMock('a', true)
      ])
    })
    await waitFor(() =>
      expect(removing.result.current.ids.has('dahl')).toBe(true)
    )
    act(() => removing.result.current.toggle('dahl', input))
    await waitFor(async () =>
      expect((await queued()).map((q) => q[1])).toEqual(['removeRecipe'])
    )
  })

  it('flag on + online: a refusal by the server is still an error', async () => {
    flagOn()
    const refused: MockedResponse = {
      request: { query: savedQuery().request.query },
      result: { data: { getSavedRecipes: [] } }
    }
    void refused
    const { SAVE_RECIPE } = await import(
      '../../../lib/apollo/graphQL/mutations'
    )
    const saving = renderHook(() => useSaved(true), {
      wrapper: wrapper([
        savedQuery(),
        {
          request: { query: SAVE_RECIPE },
          variableMatcher: () => true,
          result: { errors: [{ message: 'no' }] as never }
        }
      ])
    })
    await waitFor(() => expect(saving.result.current.loading).toBe(false))
    act(() => saving.result.current.toggle('dahl', input))
    await waitFor(() => expect(saving.result.current.error).not.toBe(''))
    expect(await queued()).toEqual([])
  })
})

const range = { from: '2026-12-14', to: '2026-12-20' }
const planQuery = (entries: object[]): MockedResponse => ({
  request: { query: GET_MEAL_PLAN, variables: range },
  result: { data: { getMealPlan: entries } }
})
const ENTRY = {
  __typename: 'MealPlanEntry',
  _id: 'e1',
  day: '2026-12-15',
  libraryId: 'dahl'
}

describe('B.9 meal plan offline', () => {
  it('flag on + offline: add, move and remove wait in the queue and show in the week', async () => {
    flagOn()
    const { result } = renderHook(() => usePlanner(true, '2026-12-14'), {
      wrapper: wrapper([planQuery([ENTRY])])
    })
    await waitFor(() => expect(result.current.entries).toHaveLength(1))
    setOnline(false)
    act(() => result.current.add('rice', '2026-12-16'))
    await waitFor(() => expect(result.current.entries).toHaveLength(2))
    const localId = result.current.entries.find(
      (e) => e.libraryId === 'rice'
    )!.id
    expect(localId.startsWith('offline-')).toBe(true)
    act(() => result.current.move(localId, '2026-12-17'))
    await waitFor(() =>
      expect(result.current.entries.find((e) => e.id === localId)?.day).toBe(
        '2026-12-17'
      )
    )
    expect(
      (await queued()).map((q) => [q[1], (q[2] as { day: string }).day])
    ).toEqual([['addMealPlanEntry', '2026-12-17']])
    act(() => result.current.move('e1', '2026-12-18'))
    await waitFor(async () => expect(await queued()).toHaveLength(2))
    act(() => result.current.remove('e1'))
    await waitFor(() =>
      expect(result.current.entries.some((e) => e.id === 'e1')).toBe(false)
    )
    expect((await queued()).map((q) => q[1])).toEqual([
      'addMealPlanEntry',
      'removeMealPlanEntry'
    ])
    act(() => result.current.remove(localId))
    await waitFor(() => expect(result.current.entries).toHaveLength(0))
    expect((await queued()).map((q) => q[1])).toEqual(['removeMealPlanEntry'])
  })

  it('flag on + offline: moving an offline entry whose add already synced queues the move', async () => {
    flagOn()
    const { result } = renderHook(() => usePlanner(true, '2026-12-14'), {
      wrapper: wrapper([planQuery([{ ...ENTRY, _id: 'offline-gone' }])])
    })
    await waitFor(() => expect(result.current.entries).toHaveLength(1))
    setOnline(false)
    act(() => result.current.move('offline-gone', '2026-12-18'))
    await waitFor(async () =>
      expect((await queued()).map((q) => q[1])).toEqual(['moveMealPlanEntry'])
    )
    act(() => result.current.remove('offline-gone'))
    await waitFor(async () =>
      expect((await queued()).map((q) => q[1])).toEqual(['removeMealPlanEntry'])
    )
  })

  it('flag on + online: changes that fail to reach the server are queued', async () => {
    flagOn()
    const fail = (
      query: MockedResponse['request']['query']
    ): MockedResponse => ({
      request: { query },
      variableMatcher: () => true,
      error: new Error('down')
    })
    const { result } = renderHook(() => usePlanner(true, '2026-12-14'), {
      wrapper: wrapper([
        planQuery([ENTRY]),
        fail(ADD_MEAL_PLAN_ENTRY),
        fail(MOVE_MEAL_PLAN_ENTRY),
        fail(REMOVE_MEAL_PLAN_ENTRY)
      ])
    })
    await waitFor(() => expect(result.current.entries).toHaveLength(1))
    act(() => result.current.add('rice', '2026-12-16'))
    await waitFor(async () =>
      expect((await queued()).map((q) => q[1])).toEqual(['addMealPlanEntry'])
    )
    act(() => result.current.move('e1', '2026-12-18'))
    await waitFor(async () =>
      expect((await queued()).map((q) => q[1])).toEqual([
        'addMealPlanEntry',
        'moveMealPlanEntry'
      ])
    )
    act(() => result.current.remove('e1'))
    await waitFor(async () =>
      expect((await queued()).map((q) => q[1])).toContain('removeMealPlanEntry')
    )
  })

  it('flag off + offline: a failed change is reported, nothing queued', async () => {
    setOnline(false)
    const { result } = renderHook(() => usePlanner(true, '2026-12-14'), {
      wrapper: wrapper([
        planQuery([ENTRY]),
        {
          request: { query: ADD_MEAL_PLAN_ENTRY },
          variableMatcher: () => true,
          error: new Error('down')
        }
      ])
    })
    await waitFor(() => expect(result.current.entries).toHaveLength(1))
    act(() => result.current.add('rice', '2026-12-16'))
    await waitFor(() => expect(result.current.error).not.toBe(''))
    expect(await queued()).toEqual([])
  })
})

const home = {
  __typename: 'Household',
  _id: 'h1',
  inviteCode: 'ABCD2345',
  memberCount: 1
}
const item = (_id: string, name: string, checked = false) => ({
  __typename: 'HouseholdItem' as const,
  _id,
  name,
  ingredientId: null,
  checked
})
const householdMocks = (list: object[]): MockedResponse[] => [
  {
    request: { query: GET_HOUSEHOLD },
    result: { data: { getHousehold: home } },
    maxUsageCount: 100
  },
  {
    request: { query: GET_HOUSEHOLD_ITEMS },
    result: { data: { getHouseholdItems: list } },
    maxUsageCount: 100
  }
]

describe('B.9 household list offline', () => {
  it('flag on + offline: add, tick and remove wait in the queue and show on the list', async () => {
    flagOn()
    const { result } = renderHook(() => useHousehold(), {
      wrapper: wrapper(householdMocks([item('i1', 'Milk')]), true)
    })
    await waitFor(() => expect(result.current.items).toHaveLength(1))
    setOnline(false)
    await act(() => result.current.add('Eggs'))
    await waitFor(() => expect(result.current.items).toHaveLength(2))
    const eggs = result.current.items.find((i) => i.name === 'Eggs')!
    expect(eggs._id.startsWith('offline-')).toBe(true)
    await act(() => result.current.toggle(eggs))
    await waitFor(() =>
      expect(result.current.items.find((i) => i.name === 'Eggs')?.checked).toBe(
        true
      )
    )
    expect(
      (await queued()).map((q) => [
        q[1],
        (q[2] as { checked: boolean }).checked
      ])
    ).toEqual([['addHouseholdItem', true]])
    await act(() => result.current.toggle(result.current.items[0]!))
    await waitFor(async () => expect(await queued()).toHaveLength(2))
    await act(() => result.current.remove(result.current.items[0]!))
    await waitFor(() =>
      expect(result.current.items.some((i) => i._id === 'i1')).toBe(false)
    )
    expect((await queued()).map((q) => q[1])).toEqual([
      'addHouseholdItem',
      'removeHouseholdItem'
    ])
    await act(() =>
      result.current.remove(
        result.current.items.find((i) => i.name === 'Eggs')!
      )
    )
    await waitFor(() => expect(result.current.items).toHaveLength(0))
    expect((await queued()).map((q) => q[1])).toEqual(['removeHouseholdItem'])
  })

  it('flag on + offline: ticking an offline item whose add already synced queues the tick', async () => {
    flagOn()
    const { result } = renderHook(() => useHousehold(), {
      wrapper: wrapper(householdMocks([item('offline-gone', 'Milk')]), true)
    })
    await waitFor(() => expect(result.current.items).toHaveLength(1))
    setOnline(false)
    await act(() => result.current.toggle(result.current.items[0]!))
    await waitFor(async () =>
      expect((await queued()).map((q) => q[1])).toEqual([
        'setHouseholdItemChecked'
      ])
    )
  })

  it('flag on + online: changes that fail to reach the server are queued', async () => {
    flagOn()
    const fail = (
      query: MockedResponse['request']['query']
    ): MockedResponse => ({
      request: { query },
      variableMatcher: () => true,
      error: new Error('down')
    })
    const { result } = renderHook(() => useHousehold(), {
      wrapper: wrapper(
        [
          ...householdMocks([item('i1', 'Milk')]),
          fail(ADD_HOUSEHOLD_ITEM),
          fail(SET_HOUSEHOLD_ITEM_CHECKED),
          fail(REMOVE_HOUSEHOLD_ITEM)
        ],
        true
      )
    })
    await waitFor(() => expect(result.current.items).toHaveLength(1))
    await act(() => result.current.add('Eggs'))
    await waitFor(() => expect(result.current.items).toHaveLength(2))
    expect((await queued()).map((q) => q[1])).toEqual(['addHouseholdItem'])
    await act(() => result.current.toggle(result.current.items[0]!))
    await waitFor(async () =>
      expect((await queued()).map((q) => q[1])).toEqual([
        'addHouseholdItem',
        'setHouseholdItemChecked'
      ])
    )
    await act(() => result.current.remove(result.current.items[0]!))
    await waitFor(async () =>
      expect((await queued()).map((q) => q[1])).toContain('removeHouseholdItem')
    )
  })

  it('flag on + online: a refusal by the server is still reported', async () => {
    flagOn()
    const { result } = renderHook(() => useHousehold(), {
      wrapper: wrapper(
        [
          ...householdMocks([item('i1', 'Milk')]),
          {
            request: { query: REMOVE_HOUSEHOLD_ITEM },
            variableMatcher: () => true,
            result: { errors: [{ message: 'no' }] as never }
          },
          {
            request: { query: ADD_HOUSEHOLD_ITEM },
            variableMatcher: () => true,
            result: { errors: [{ message: 'no' }] as never }
          },
          {
            request: { query: SET_HOUSEHOLD_ITEM_CHECKED },
            variableMatcher: () => true,
            result: { errors: [{ message: 'no' }] as never }
          }
        ],
        true
      )
    })
    await waitFor(() => expect(result.current.items).toHaveLength(1))
    await act(async () => {
      await result.current
        .remove(result.current.items[0]!)
        .catch(() => undefined)
    })
    await act(async () => {
      await result.current.add('Eggs').catch(() => undefined)
    })
    await act(async () => {
      await result.current
        .toggle(result.current.items[0]!)
        .catch(() => undefined)
    })
    expect(await queued()).toEqual([])
  })
})

const refusal = (
  query: MockedResponse['request']['query']
): MockedResponse => ({
  request: { query },
  variableMatcher: () => true,
  result: { errors: [{ message: 'no' }] as never }
})

describe('B.9 refusals and edge cases', () => {
  it('meal plan, flag off: failed moves and removals are reported', async () => {
    const down = (
      query: MockedResponse['request']['query']
    ): MockedResponse => ({
      request: { query },
      variableMatcher: () => true,
      error: new Error('down')
    })
    const { result } = renderHook(() => usePlanner(true, '2026-12-14'), {
      wrapper: wrapper([
        planQuery([ENTRY]),
        down(MOVE_MEAL_PLAN_ENTRY),
        down(REMOVE_MEAL_PLAN_ENTRY)
      ])
    })
    await waitFor(() => expect(result.current.entries).toHaveLength(1))
    act(() => result.current.move('e1', '2026-12-18'))
    await waitFor(() => expect(result.current.error).not.toBe(''))
    act(() => result.current.remove('e1'))
    await waitFor(() => expect(result.current.error).not.toBe(''))
    expect(await queued()).toEqual([])
  })

  it('meal plan, flag on + online: refusals by the server are reported, not queued', async () => {
    flagOn()
    const { result } = renderHook(() => usePlanner(true, '2026-12-14'), {
      wrapper: wrapper([
        planQuery([ENTRY]),
        refusal(ADD_MEAL_PLAN_ENTRY),
        refusal(MOVE_MEAL_PLAN_ENTRY),
        refusal(REMOVE_MEAL_PLAN_ENTRY)
      ])
    })
    await waitFor(() => expect(result.current.entries).toHaveLength(1))
    act(() => result.current.add('rice', '2026-12-16'))
    await waitFor(() => expect(result.current.error).not.toBe(''))
    act(() => result.current.move('e1', '2026-12-18'))
    await waitFor(() => expect(result.current.error).not.toBe(''))
    act(() => result.current.remove('e1'))
    await waitFor(() => expect(result.current.error).not.toBe(''))
    expect(await queued()).toEqual([])
  })

  it('meal plan, flag on + offline: a change shows even when the week is not cached', async () => {
    flagOn()
    const { result } = renderHook(() => usePlanner(true, '2026-12-14'), {
      wrapper: wrapper([
        {
          request: { query: GET_MEAL_PLAN, variables: range },
          error: new Error('down')
        }
      ])
    })
    setOnline(false)
    act(() => result.current.add('rice', '2026-12-16'))
    await waitFor(async () =>
      expect((await queued()).map((q) => q[1])).toEqual(['addMealPlanEntry'])
    )
  })

  it('saved recipes, flag on + online: a refused unsave is reported, not queued', async () => {
    flagOn()
    const { REMOVE_RECIPE } = await import(
      '../../../lib/apollo/graphQL/mutations'
    )
    const { result } = renderHook(() => useSaved(true), {
      wrapper: wrapper([
        savedQuery([savedRecipe('dahl', 'a')]),
        refusal(REMOVE_RECIPE)
      ])
    })
    await waitFor(() => expect(result.current.ids.has('dahl')).toBe(true))
    act(() => result.current.toggle('dahl', input))
    await waitFor(() => expect(result.current.error).not.toBe(''))
    expect(await queued()).toEqual([])
  })

  it('household, flag on + offline: ticking shows even when the list is not cached', async () => {
    flagOn()
    const { result } = renderHook(() => useHousehold(), {
      wrapper: wrapper(
        [
          {
            request: { query: GET_HOUSEHOLD },
            result: { data: { getHousehold: home } },
            maxUsageCount: 100
          },
          {
            request: { query: GET_HOUSEHOLD_ITEMS },
            error: new Error('down'),
            maxUsageCount: 100
          }
        ],
        true
      )
    })
    await waitFor(() => expect(result.current.household).not.toBeNull())
    setOnline(false)
    await act(() => result.current.toggle(item('i1', 'Milk')))
    await waitFor(async () =>
      expect((await queued()).map((q) => q[1])).toEqual([
        'setHouseholdItemChecked'
      ])
    )
  })
})
