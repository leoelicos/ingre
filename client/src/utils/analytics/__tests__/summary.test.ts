import type { LoggedEvent } from '../events'
import { countSince, ownerSummary } from '../summary'

const now = new Date('2026-12-14T10:00:00.000Z')
const daysAgo = (days: number): string =>
  new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString()
const event = (name: LoggedEvent['name'], days: number): LoggedEvent => ({
  name,
  at: daysAgo(days),
  props: {}
})

const log: LoggedEvent[] = [
  event('ticket_added', 1),
  event('ticket_added', 6),
  event('ticket_added', 20),
  event('ticket_added', 40),
  event('recipe_viewed', 2),
  event('recipe_viewed', 29),
  event('recipe_viewed', 31),
  event('ingredient_searched', 1)
]

describe('Feature: Owner analytics counts (A.20)', () => {
  it('Scenario: counts one event within a window of days', () => {
    expect(countSince(log, 'ticket_added', 7, now)).toBe(2)
    expect(countSince(log, 'ticket_added', 30, now)).toBe(3)
    expect(countSince(log, 'recipe_viewed', 7, now)).toBe(1)
    expect(countSince(log, 'recipe_viewed', 30, now)).toBe(2)
  })

  it('Scenario: the summary has lists created and recipes viewed for 7 and 30 days', () => {
    expect(ownerSummary(log, now)).toEqual({
      listsCreated: { days7: 2, days30: 3 },
      recipesViewed: { days7: 1, days30: 2 }
    })
    expect(ownerSummary([], now)).toEqual({
      listsCreated: { days7: 0, days30: 0 },
      recipesViewed: { days7: 0, days30: 0 }
    })
  })

  it('Scenario: events with an unreadable time are ignored', () => {
    expect(
      countSince(
        [{ name: 'ticket_added', at: 'not a date', props: {} }],
        'ticket_added',
        7,
        now
      )
    ).toBe(0)
  })
})

describe('Feature: Owner analytics counts with the current time (A.20)', () => {
  it('Scenario: without a time given, it counts up to now', () => {
    const recent: LoggedEvent = {
      name: 'ticket_added',
      at: new Date(Date.now() - 60_000).toISOString(),
      props: {}
    }
    expect(countSince([recent], 'ticket_added', 7)).toBe(1)
    expect(ownerSummary([recent]).listsCreated.days30).toBe(1)
  })
})
