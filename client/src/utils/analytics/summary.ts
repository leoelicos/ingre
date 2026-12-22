/*
 * Owner analytics (A.20): counts from the local event log (#222). Nothing is sent anywhere,
 * and no paid analytics is used.
 */
import type { EventName, LoggedEvent } from './events'

const DAY_MS = 24 * 60 * 60 * 1000

/** How many events of one kind happened in the last `days` days. */
export const countSince = (
  events: readonly LoggedEvent[],
  name: EventName,
  days: number,
  now: Date = new Date()
): number => {
  const from = now.getTime() - days * DAY_MS
  return events.filter((event) => {
    const at = Date.parse(event.at)
    return (
      event.name === name &&
      !Number.isNaN(at) &&
      at >= from &&
      at <= now.getTime()
    )
  }).length
}

export interface WindowCounts {
  readonly days7: number
  readonly days30: number
}

export interface OwnerSummary {
  /** recipes added to the list (ticket_added) */
  readonly listsCreated: WindowCounts
  readonly recipesViewed: WindowCounts
}

const windows = (
  events: readonly LoggedEvent[],
  name: EventName,
  now: Date
): WindowCounts => ({
  days7: countSince(events, name, 7, now),
  days30: countSince(events, name, 30, now)
})

export const ownerSummary = (
  events: readonly LoggedEvent[],
  now: Date = new Date()
): OwnerSummary => ({
  listsCreated: windows(events, 'ticket_added', now),
  recipesViewed: windows(events, 'recipe_viewed', now)
})
