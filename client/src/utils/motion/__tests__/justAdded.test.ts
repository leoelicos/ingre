import { act, renderHook } from '@testing-library/react'
import { useJustAdded } from '../justAdded'

describe('Feature: list-add feedback (A.16)', () => {
  it('Scenario: nothing is new on the first render', () => {
    const { result } = renderHook(() => useJustAdded(['a', 'b']))
    expect([...result.current]).toEqual([])
  })

  it('Scenario: only ids that arrive later count as just added', () => {
    const { result, rerender } = renderHook(({ ids }) => useJustAdded(ids), {
      initialProps: { ids: ['a', 'b'] }
    })
    act(() => rerender({ ids: ['a', 'b', 'c'] }))
    expect([...result.current]).toEqual(['c'])
    act(() => rerender({ ids: ['b', 'c', 'd'] }))
    expect([...result.current]).toEqual(['d'])
  })

  it('Scenario: removing an item adds nothing', () => {
    const { result, rerender } = renderHook(({ ids }) => useJustAdded(ids), {
      initialProps: { ids: ['a', 'b'] }
    })
    act(() => rerender({ ids: ['a'] }))
    expect([...result.current]).toEqual([])
  })
})
