import {
  EXPIRY_ALERT_DAYS,
  PANTRY_KEY,
  daysUntil,
  expiryBadge,
  expiringSoon,
  isoDay,
  parsePantry
} from '../expiry'
import type { PantryItem } from '../expiry'

const TODAY = '2026-12-14'
const item = (id: string, expiresAt: string | null): PantryItem => ({
  id,
  ingredientId: 'butter',
  name: id,
  expiresAt
})

describe('Feature: Expiry-aware pantry (A.6)', () => {
  it('Scenario: the alert window is 3 days and the store key is stable', () => {
    expect(EXPIRY_ALERT_DAYS).toBe(3)
    expect(PANTRY_KEY).toBe('ingre.pantry')
  })

  it('Scenario: isoDay writes a local calendar day', () => {
    expect(isoDay(new Date(2026, 11, 4, 23, 59))).toBe('2026-12-04')
  })

  it('Scenario: daysUntil counts whole calendar days, across a month end', () => {
    expect(daysUntil('2026-12-14', TODAY)).toBe(0)
    expect(daysUntil('2026-12-17', TODAY)).toBe(3)
    expect(daysUntil('2026-12-13', TODAY)).toBe(-1)
    expect(daysUntil('2027-01-02', TODAY)).toBe(19)
  })

  it('Scenario: items expiring in 3 days or fewer are in the alert query, soonest first', () => {
    const items = [
      item('far', '2026-12-25'),
      item('four', '2026-12-18'),
      item('three', '2026-12-17'),
      item('today', '2026-12-14'),
      item('expired', '2026-12-10'),
      item('none', null)
    ]
    expect(expiringSoon(items, TODAY).map((i) => i.id)).toEqual([
      'expired',
      'today',
      'three'
    ])
    expect(expiringSoon(items, TODAY, 4).map((i) => i.id)).toContain('four')
  })

  it('Scenario: an item with no date never alerts', () => {
    expect(expiringSoon([item('none', null)], TODAY)).toEqual([])
  })

  it('Scenario: the badge says how soon, and is absent beyond 3 days or with no date', () => {
    expect(expiryBadge(item('a', '2026-12-10'), TODAY)).toEqual({
      key: 'pantry.badge.expired',
      days: -4
    })
    expect(expiryBadge(item('a', '2026-12-14'), TODAY)).toEqual({
      key: 'pantry.badge.today',
      days: 0
    })
    expect(expiryBadge(item('a', '2026-12-15'), TODAY)).toEqual({
      key: 'pantry.badge.tomorrow',
      days: 1
    })
    expect(expiryBadge(item('a', '2026-12-17'), TODAY)).toEqual({
      key: 'pantry.badge.days',
      days: 3
    })
    expect(expiryBadge(item('a', '2026-12-18'), TODAY)).toBeNull()
    expect(expiryBadge(item('a', null), TODAY)).toBeNull()
  })

  it('Scenario: stored items keep the good rows and drop the malformed ones', () => {
    expect(parsePantry('nope')).toBeNull()
    expect(
      parsePantry([
        {
          id: '1',
          ingredientId: 'butter',
          name: 'butter',
          expiresAt: '2026-12-20'
        },
        { id: '2', ingredientId: null, name: 'jam', expiresAt: null },
        { id: '3', ingredientId: 'butter', name: 'x', expiresAt: '20/12/2026' },
        { id: 4, ingredientId: null, name: 'y', expiresAt: null },
        null,
        [],
        { id: '5', ingredientId: 7, name: 'z', expiresAt: null }
      ])
    ).toEqual([
      {
        id: '1',
        ingredientId: 'butter',
        name: 'butter',
        expiresAt: '2026-12-20'
      },
      { id: '2', ingredientId: null, name: 'jam', expiresAt: null }
    ])
  })
})
