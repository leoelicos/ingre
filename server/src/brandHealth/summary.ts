/*
 * D.20: key event counts from analytics_events, the opt-in Postgres event log added by
 * D.6 (PR #392, migration 0010_analytics_events.sql). This PR depends on #392.
 */
import { readInt, readString, type SqlClient } from '../postgres/sql'

type Env = Readonly<Record<string, string | undefined>>

/** Server switch: BRAND_HEALTH=on. Off by default. */
export const brandHealthEnabled = (env: Env): boolean =>
  env['BRAND_HEALTH'] === 'on'

/** The key events (the names D.6 stores). */
export const BRAND_EVENT_NAMES = [
  'ingredient_searched',
  'suggestion_shown',
  'ticket_added',
  'mode_switched',
  'war_room_item_added'
] as const

export interface EventCount {
  readonly name: string
  readonly count: number
}

export interface BrandHealthSummary {
  readonly events: ReadonlyArray<EventCount>
  readonly total: number
}

/** How many of each key event are stored, in BRAND_EVENT_NAMES order, plus the total. */
export const brandHealthSummary = async (
  db: SqlClient
): Promise<BrandHealthSummary> => {
  const rows = await db.query(
    'select name, count(*) as count from analytics_events group by name'
  )
  const counts = new Map(
    rows.map((row) => [readString(row, 'name'), readInt(row, 'count')])
  )
  const events = BRAND_EVENT_NAMES.map((name) => ({
    name,
    count: counts.get(name) ?? 0
  }))
  return { events, total: events.reduce((sum, e) => sum + e.count, 0) }
}
