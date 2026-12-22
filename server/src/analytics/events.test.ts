/*
 * D.6: opt-in Postgres event logging (owner's decision, 21 Dec 2026). Off unless
 * ANALYTICS_EVENTS=on. Events are anonymous: no user, no IP, no free text.
 */
import { createMigratedTestDb } from '../test-utils/pg'
import { setDb } from '../postgres/db'
import { readInt, readString } from '../postgres/sql'
import { listMigrations } from '../postgres/migrate'
import {
  analyticsEventsEnabled,
  countByName,
  insertEvent,
  parseIncomingEvent,
  SERVER_EVENT_NAMES
} from './events'
import { analyticsEventsHandler } from './route'

jest.setTimeout(60000)

const at = '2026-12-21T10:00:00.000Z'

describe('migration 0010', () => {
  it('adds the analytics_events table', () => {
    const names = listMigrations().map(({ name }) => name)
    expect(names).toContain('0010_analytics_events.sql')
  })
})

describe('analyticsEventsEnabled', () => {
  it('is off unless ANALYTICS_EVENTS is on', () => {
    expect(analyticsEventsEnabled({})).toBe(false)
    expect(analyticsEventsEnabled({ ANALYTICS_EVENTS: 'off' })).toBe(false)
    expect(analyticsEventsEnabled({ ANALYTICS_EVENTS: 'on' })).toBe(true)
  })
})

describe('parseIncomingEvent', () => {
  it.each([...SERVER_EVENT_NAMES])('accepts %s', (name) => {
    expect(parseIncomingEvent({ name, at, props: {}, consent: true })).toEqual({
      name,
      at,
      props: {}
    })
  })

  it('keeps plain props but drops free text (query, item) and unknown keys', () => {
    expect(
      parseIncomingEvent({
        name: 'ingredient_searched',
        at,
        props: { query: 'eggs', ingredients: 2, recipes: 3, email: 'a@b.c' },
        consent: true
      })
    ).toEqual({
      name: 'ingredient_searched',
      at,
      props: { ingredients: 2, recipes: 3 }
    })
  })

  it('treats missing props as empty', () => {
    expect(
      parseIncomingEvent({ name: 'ticket_added', at, consent: true })
    ).toEqual({ name: 'ticket_added', at, props: {} })
  })

  it.each([
    ['not an object', null],
    ['an array', []],
    ['no consent', { name: 'ticket_added', at, consent: false }],
    ['consent not stated', { name: 'ticket_added', at }],
    ['unknown name', { name: 'page_view', at, consent: true }],
    ['bad time', { name: 'ticket_added', at: 'yesterday', consent: true }],
    [
      'props not an object',
      { name: 'ticket_added', at, props: 3, consent: true }
    ],
    [
      'nested prop',
      { name: 'ticket_added', at, props: { a: { b: 1 } }, consent: true }
    ]
  ])('rejects %s', (_label, body) => {
    expect(parseIncomingEvent(body)).toBeNull()
  })
})

describe('insertEvent and countByName', () => {
  it('stores events and counts them by name', async () => {
    const { db, close } = await createMigratedTestDb()
    await insertEvent(db, {
      name: 'ticket_added',
      at,
      props: { recipeId: 'r1' }
    })
    await insertEvent(db, { name: 'ticket_added', at, props: {} })
    await insertEvent(db, { name: 'ingredient_searched', at, props: {} })
    expect(await countByName(db)).toEqual([
      { name: 'ingredient_searched', count: 1 },
      { name: 'ticket_added', count: 2 }
    ])
    const columns = await db.query(
      'select column_name from information_schema.columns where table_name = $1 order by column_name',
      ['analytics_events']
    )
    expect(columns.map((row) => readString(row, 'column_name'))).toEqual([
      'id',
      'name',
      'occurred_at',
      'props',
      'received_at'
    ])
    const rows = await db.query('select count(*) as n from analytics_events')
    expect(readInt(rows[0] ?? {}, 'n')).toBe(3)
    await close()
  })
})

type FakeRes = {
  statusCode: number
  body: unknown
  headers: Record<string, string>
  status: (code: number) => FakeRes
  json: (body: unknown) => FakeRes
  end: () => FakeRes
  setHeader: (key: string, value: string) => void
}

const fakeRes = (): FakeRes => {
  const res: FakeRes = {
    statusCode: 200,
    body: undefined,
    headers: {},
    status(code) {
      res.statusCode = code
      return res
    },
    json(body) {
      res.body = body
      return res
    },
    end() {
      return res
    },
    setHeader(key, value) {
      res.headers[key] = value
    }
  }
  return res
}

describe('POST /analytics/events', () => {
  it('answers 404 and stores nothing while ANALYTICS_EVENTS is off', async () => {
    const { db, close } = await createMigratedTestDb()
    setDb(db)
    const res = fakeRes()
    await analyticsEventsHandler({})(
      { body: { name: 'ticket_added', at, consent: true } } as never,
      res as never
    )
    expect(res.statusCode).toBe(404)
    expect(await countByName(db)).toEqual([])
    setDb(null)
    await close()
  })

  it('stores a valid consented event when on', async () => {
    const { db, close } = await createMigratedTestDb()
    setDb(db)
    const res = fakeRes()
    await analyticsEventsHandler({ ANALYTICS_EVENTS: 'on' })(
      {
        body: {
          name: 'ticket_added',
          at,
          props: { recipeId: 'r1' },
          consent: true
        }
      } as never,
      res as never
    )
    expect(res.statusCode).toBe(204)
    expect(await countByName(db)).toEqual([{ name: 'ticket_added', count: 1 }])
    setDb(null)
    await close()
  })

  it('answers 400 for an invalid event when on', async () => {
    const res = fakeRes()
    await analyticsEventsHandler({ ANALYTICS_EVENTS: 'on' })(
      { body: { name: 'ticket_added', at } } as never,
      res as never
    )
    expect(res.statusCode).toBe(400)
  })

  it('answers 503 when the database fails', async () => {
    setDb(null)
    const res = fakeRes()
    await analyticsEventsHandler({ ANALYTICS_EVENTS: 'on' })(
      { body: { name: 'ticket_added', at, consent: true } } as never,
      res as never
    )
    expect(res.statusCode).toBe(503)
  })

  it('answers the CORS preflight', () => {
    const res = fakeRes()
    analyticsEventsHandler({}).preflight({} as never, res as never)
    expect(res.statusCode).toBe(204)
    expect(res.headers['Access-Control-Allow-Origin']).toBe('*')
  })
})

describe('parseIncomingEvent bounds', () => {
  it('rejects oversized prop strings and non-finite numbers', () => {
    expect(
      parseIncomingEvent({
        name: 'ticket_added',
        at,
        consent: true,
        props: { recipeId: 'r'.repeat(129) }
      })
    ).toBeNull()
    expect(
      parseIncomingEvent({
        name: 'ticket_added',
        at,
        consent: true,
        props: { ingredients: Number.NaN }
      })
    ).toBeNull()
  })
})
