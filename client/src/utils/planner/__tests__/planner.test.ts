import {
  addDays,
  isoDay,
  mondayOf,
  parsePlan,
  planReducer,
  weekDays
} from '../planner'
import type { PlanEntry } from '../planner'

const entry = (id: string, day: string, libraryId = 'dahl'): PlanEntry => ({
  id,
  day,
  libraryId
})

describe('Feature: Meal planner state (A.13)', () => {
  it('Scenario: days are local calendar days and add across month ends', () => {
    expect(isoDay(new Date(2026, 11, 4, 23, 59))).toBe('2026-12-04')
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('Scenario: a week starts on Monday and has seven days', () => {
    expect(mondayOf('2026-12-14')).toBe('2026-12-14')
    expect(mondayOf('2026-12-16')).toBe('2026-12-14')
    expect(mondayOf('2026-12-20')).toBe('2026-12-14')
    expect(weekDays('2026-12-28')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03'
    ])
  })

  it('Scenario: add puts a recipe on a day, once', () => {
    const one = planReducer([], {
      type: 'add',
      id: 'a',
      day: '2026-12-14',
      libraryId: 'dahl'
    })
    expect(one).toEqual([entry('a', '2026-12-14')])
    const again = planReducer(one, {
      type: 'add',
      id: 'b',
      day: '2026-12-14',
      libraryId: 'dahl'
    })
    expect(again).toBe(one)
    expect(
      planReducer(one, {
        type: 'add',
        id: 'c',
        day: '2026-12-15',
        libraryId: 'dahl'
      })
    ).toHaveLength(2)
  })

  it('Scenario: move changes the day, merges a clash, and ignores an unknown entry', () => {
    const state = [entry('a', '2026-12-14'), entry('b', '2026-12-15')]
    expect(
      planReducer(state, { type: 'move', id: 'a', day: '2026-12-16' })
    ).toEqual([entry('a', '2026-12-16'), entry('b', '2026-12-15')])
    expect(
      planReducer(state, { type: 'move', id: 'a', day: '2026-12-15' })
    ).toEqual([entry('b', '2026-12-15')])
    expect(
      planReducer(state, { type: 'move', id: 'a', day: '2026-12-14' })
    ).toBe(state)
    expect(
      planReducer(state, { type: 'move', id: 'zzz', day: '2026-12-16' })
    ).toBe(state)
  })

  it('Scenario: remove drops one entry', () => {
    const state = [entry('a', '2026-12-14'), entry('b', '2026-12-15')]
    expect(planReducer(state, { type: 'remove', id: 'a' })).toEqual([
      entry('b', '2026-12-15')
    ])
    expect(planReducer(state, { type: 'remove', id: 'zzz' })).toEqual(state)
  })

  it('Scenario: stored plans keep good entries and drop bad ones', () => {
    expect(parsePlan('nope')).toBeNull()
    expect(
      parsePlan([
        entry('a', '2026-12-14'),
        { id: 'b', day: 'tomorrow', libraryId: 'dahl' },
        { id: 3, day: '2026-12-14', libraryId: 'dahl' },
        { id: 'c', day: '2026-12-14', libraryId: '' },
        null,
        []
      ])
    ).toEqual([entry('a', '2026-12-14')])
  })
})
