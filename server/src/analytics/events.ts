/*
 * D.6: opt-in Postgres event logging. Anonymous: the row keeps the event name, when it
 * happened, and plain counts/ids. Free text the person typed (query, item) is dropped.
 */
import { readInt, readString, type SqlClient } from '../postgres/sql'

type Env = Readonly<Record<string, string | undefined>>

/** Server switch: ANALYTICS_EVENTS=on. Off by default. */
export const analyticsEventsEnabled = (env: Env): boolean =>
  env['ANALYTICS_EVENTS'] === 'on'

export const SERVER_EVENT_NAMES = [
  'ingredient_searched',
  'suggestion_shown',
  'ticket_added',
  'mode_switched',
  'war_room_item_added'
] as const

export type ServerEventName = (typeof SERVER_EVENT_NAMES)[number]

type Value = string | number | boolean

export interface IncomingEvent {
  readonly name: ServerEventName
  readonly at: string
  readonly props: Readonly<Record<string, Value>>
}

/** The only props stored: counts and ids. Free text (query, item) and anything else is dropped. */
const KEPT_PROPS = ['ingredients', 'recipes', 'recipeId', 'from', 'to']

const MAX_PROP_STRING_LENGTH = 128

const isValue = (value: unknown): value is Value =>
  (typeof value === 'string' && value.length <= MAX_PROP_STRING_LENGTH) ||
  (typeof value === 'number' && Number.isFinite(value)) ||
  typeof value === 'boolean'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const cleanProps = (props: unknown): Record<string, Value> | null => {
  if (props === undefined) return {}
  if (!isRecord(props)) return null
  const entries = Object.entries(props)
  if (!entries.every(([, value]) => isValue(value))) return null
  return Object.fromEntries(
    entries.filter(([key]) => KEPT_PROPS.includes(key))
  ) as Record<string, Value>
}

/** The event a request body describes, or null when it is not a valid consented event. */
export const parseIncomingEvent = (body: unknown): IncomingEvent | null => {
  if (!isRecord(body)) return null
  const { name, at, props, consent } = body
  const known = SERVER_EVENT_NAMES.find((candidate) => candidate === name)
  if (known === undefined || consent !== true) return null
  if (typeof at !== 'string' || Number.isNaN(Date.parse(at))) return null
  const cleaned = cleanProps(props)
  return cleaned === null ? null : { name: known, at, props: cleaned }
}

export const insertEvent = async (
  db: SqlClient,
  event: IncomingEvent
): Promise<void> => {
  await db.query(
    'insert into analytics_events (name, occurred_at, props) values ($1, $2, $3::jsonb)',
    [event.name, event.at, JSON.stringify(event.props)]
  )
}

export interface NameCount {
  readonly name: string
  readonly count: number
}

/** How many events of each name are stored, by name. For the admin view (D.20). */
export const countByName = async (
  db: SqlClient
): Promise<ReadonlyArray<NameCount>> =>
  (
    await db.query(
      'select name, count(*) as count from analytics_events group by name order by name'
    )
  ).map((row) => ({
    name: readString(row, 'name'),
    count: readInt(row, 'count')
  }))
