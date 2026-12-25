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
import { SAVE_RECIPE } from '../../../lib/apollo/graphQL/mutations'
import { newCopy, saveInput } from '../../balance/copies'
import { catalogue } from '../../library/recipeLibrary'
import { optimisticSaved, useSaved } from '../useSaved'

const dahl = recipeById('dahl')
const input = saveInput(dahl, newCopy('dahl'), catalogue)

const wrapper =
  (mocks: readonly MockedResponse[]) =>
  ({ children }: { children: ReactNode }) =>
    <MockedProvider mocks={mocks}>{children}</MockedProvider>

const flag = (on: boolean) =>
  localStorage.setItem('ingre.flags', on ? '["optimistic"]' : '[]')

describe('Feature: Optimistic hearts (A.17)', () => {
  beforeEach(() => {
    localStorage.clear()
    flag(false)
  })

  it('Scenario: flag off, the heart waits for the server', async () => {
    const { result } = renderHook(() => useSaved(true), {
      wrapper: wrapper([savedQuery(), saveMock('dahl')])
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    act(() => result.current.toggle('dahl', input))
    expect(result.current.ids.has('dahl')).toBe(false)
    await waitFor(() => expect(result.current.ids.has('dahl')).toBe(true))
  })

  it('Scenario: flag on, saving fills the heart at once', async () => {
    flag(true)
    const { result } = renderHook(() => useSaved(true), {
      wrapper: wrapper([savedQuery(), saveMock('dahl')])
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    act(() => result.current.toggle('dahl', input))
    expect(result.current.ids.has('dahl')).toBe(true)
    await waitFor(() => expect(result.current.ids.has('dahl')).toBe(true))
  })

  it('Scenario: flag on, a failed save takes the heart back and says so', async () => {
    flag(true)
    const { result } = renderHook(() => useSaved(true), {
      wrapper: wrapper([savedQuery(), saveFails()])
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    act(() => result.current.toggle('dahl', input))
    expect(result.current.ids.has('dahl')).toBe(true)
    await waitFor(() => expect(result.current.error).not.toBe(''))
    expect(result.current.ids.has('dahl')).toBe(false)
  })

  it('Scenario: flag on, unsaving empties the heart at once', async () => {
    flag(true)
    const { result } = renderHook(() => useSaved(true), {
      wrapper: wrapper([
        savedQuery([savedRecipe('dahl')]),
        removeMock('saved-dahl')
      ])
    })
    await waitFor(() => expect(result.current.ids.has('dahl')).toBe(true))
    act(() => result.current.toggle('dahl', input))
    expect(result.current.ids.has('dahl')).toBe(false)
    await waitFor(() => expect(result.current.ids.has('dahl')).toBe(false))
  })

  it('Scenario: flag on, a failed unsave brings the heart back', async () => {
    flag(true)
    const { result } = renderHook(() => useSaved(true), {
      wrapper: wrapper([
        savedQuery([savedRecipe('dahl')]),
        removeMock('saved-dahl', true)
      ])
    })
    await waitFor(() => expect(result.current.ids.has('dahl')).toBe(true))
    act(() => result.current.toggle('dahl', input))
    expect(result.current.ids.has('dahl')).toBe(false)
    await waitFor(() => expect(result.current.error).not.toBe(''))
    expect(result.current.ids.has('dahl')).toBe(true)
  })

  it('Scenario: loading is true until the saved recipes arrive', async () => {
    const { result } = renderHook(() => useSaved(true), {
      wrapper: wrapper([savedQuery()])
    })
    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.loading).toBe(false))
  })

  it('Scenario: signed out, nothing loads', () => {
    const { result } = renderHook(() => useSaved(false), {
      wrapper: wrapper([])
    })
    expect(result.current.loading).toBe(false)
  })

  it('Scenario: optimisticSaved falls back to name when libraryId is null', () => {
    const placeholder = optimisticSaved({ ...input, libraryId: null })
    expect(placeholder._id).toBe('optimistic-' + input.name)
    expect(placeholder.libraryId).toBeNull()
  })

  it('Scenario: save update does not duplicate an existing recipe id', async () => {
    const existing = savedRecipe('other', 'saved-dahl')
    const { result } = renderHook(() => useSaved(true), {
      wrapper: wrapper([savedQuery([existing]), saveMock('dahl')])
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    act(() => result.current.toggle('dahl', input))
    await waitFor(() => expect(result.current.ids.has('other')).toBe(true))
  })

  it('Scenario: empty save response leaves saved recipes unchanged', async () => {
    const emptySave: MockedResponse = {
      request: { query: SAVE_RECIPE },
      variableMatcher: () => true,
      result: { data: null }
    }
    const { result } = renderHook(() => useSaved(true), {
      wrapper: wrapper([savedQuery(), emptySave])
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    act(() => result.current.toggle('dahl', input))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(result.current.ids.has('dahl')).toBe(false)
  })
})
