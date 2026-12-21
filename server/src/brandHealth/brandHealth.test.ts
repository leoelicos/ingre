/*
 * D.20: brand health dashboard. An admin-only view of key event counts from
 * analytics_events (D.6, PR #392, migration 0010). Off unless BRAND_HEALTH=on.
 * Admins are the Firebase UIDs listed in ADMIN_USER_IDS.
 */
import { createMigratedTestDb } from '../test-utils/pg'
import { setDb } from '../postgres/db'
import type { SqlClient } from '../postgres/sql'
import type { VerifyIdToken } from '../utils/firebase'
import { adminUserIds, isAdmin } from './admin'
import {
  BRAND_EVENT_NAMES,
  brandHealthEnabled,
  brandHealthSummary
} from './summary'
import { brandHealthHandler } from './route'

jest.setTimeout(60000)

/** The analytics_events table as D.6 (#392) defines it, when 0010 is not on this branch. */
const ensureEventsTable = async (db: SqlClient): Promise<void> => {
  await db.query(`create table if not exists analytics_events (
    id bigint generated always as identity primary key,
    name text not null,
    occurred_at timestamptz not null,
    props jsonb not null default '{}'::jsonb,
    received_at timestamptz not null default now()
  )`)
  await db.query('delete from analytics_events')
}

const addEvent = (db: SqlClient, name: string) =>
  db.query(
    'insert into analytics_events (name, occurred_at) values ($1, now())',
    [name]
  )

const verify: VerifyIdToken = async (token) => {
  if (token === 'admin-token')
    return { uid: 'admin-1', email: null, emailVerified: true, name: null }
  if (token === 'user-token')
    return { uid: 'user-1', email: null, emailVerified: true, name: null }
  throw new Error('invalid token')
}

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

const on = { BRAND_HEALTH: 'on', ADMIN_USER_IDS: 'admin-1, admin-2' }

const call = async (
  env: Record<string, string>,
  authorization?: string,
  checker: VerifyIdToken | null = verify
) => {
  const res = fakeRes()
  await brandHealthHandler(env, () => checker)(
    { headers: authorization === undefined ? {} : { authorization } } as never,
    res as never
  )
  return res
}

describe('admin allowlist', () => {
  it('reads the comma-separated Firebase UIDs in ADMIN_USER_IDS', () => {
    expect(adminUserIds({ ADMIN_USER_IDS: ' a , b,,' })).toEqual(['a', 'b'])
    expect(adminUserIds({})).toEqual([])
  })

  it('is admin only for a listed UID', () => {
    expect(isAdmin('a', { ADMIN_USER_IDS: 'a,b' })).toBe(true)
    expect(isAdmin('c', { ADMIN_USER_IDS: 'a,b' })).toBe(false)
    expect(isAdmin('a', {})).toBe(false)
  })
})

describe('brandHealthEnabled', () => {
  it('is off unless BRAND_HEALTH is on', () => {
    expect(brandHealthEnabled({})).toBe(false)
    expect(brandHealthEnabled({ BRAND_HEALTH: 'off' })).toBe(false)
    expect(brandHealthEnabled({ BRAND_HEALTH: 'on' })).toBe(true)
  })
})

describe('brandHealthSummary', () => {
  it('counts every key event, with zero for events never logged, and a total', async () => {
    const { db, close } = await createMigratedTestDb()
    await ensureEventsTable(db)
    await addEvent(db, 'ticket_added')
    await addEvent(db, 'ticket_added')
    await addEvent(db, 'mode_switched')
    const summary = await brandHealthSummary(db)
    expect(summary.events.map((e) => e.name)).toEqual([...BRAND_EVENT_NAMES])
    expect(summary.events.find((e) => e.name === 'ticket_added')?.count).toBe(2)
    expect(summary.events.find((e) => e.name === 'mode_switched')?.count).toBe(
      1
    )
    expect(
      summary.events.find((e) => e.name === 'ingredient_searched')?.count
    ).toBe(0)
    expect(summary.total).toBe(3)
    await close()
  })
})

describe('GET /admin/brand-health', () => {
  let db: SqlClient
  let close: () => Promise<void>

  beforeAll(async () => {
    const test = await createMigratedTestDb()
    db = test.db
    close = test.close
    await ensureEventsTable(db)
    setDb(db)
  })
  afterAll(async () => {
    setDb(null)
    await close()
  })

  it('answers 404 while BRAND_HEALTH is off', async () => {
    expect((await call({}, 'Bearer admin-token')).statusCode).toBe(404)
  })

  it('answers 401 with no token, a non-Bearer header, or an invalid token', async () => {
    expect((await call(on)).statusCode).toBe(401)
    expect((await call(on, 'Basic abc')).statusCode).toBe(401)
    expect((await call(on, 'Bearer ')).statusCode).toBe(401)
    expect((await call(on, 'Bearer nope')).statusCode).toBe(401)
  })

  it('answers 401 when Firebase sign-in is not configured on the server', async () => {
    expect((await call(on, 'Bearer admin-token', null)).statusCode).toBe(401)
  })

  it('answers 403 for a signed-in person who is not an admin', async () => {
    expect((await call(on, 'Bearer user-token')).statusCode).toBe(403)
  })

  it('returns the counts to an admin', async () => {
    const res = await call(on, 'Bearer admin-token')
    expect(res.statusCode).toBe(200)
    const body = res.body as { events: unknown[]; total: number }
    expect(body.events).toHaveLength(BRAND_EVENT_NAMES.length)
    expect(typeof body.total).toBe('number')
    expect(res.headers['Access-Control-Allow-Origin']).toBe('*')
  })

  it('answers 503 when the events table cannot be read', async () => {
    setDb(null)
    expect((await call(on, 'Bearer admin-token')).statusCode).toBe(503)
    setDb(db)
  })

  it('answers the CORS preflight', () => {
    const res = fakeRes()
    brandHealthHandler({}, () => null).preflight({} as never, res as never)
    expect(res.statusCode).toBe(204)
    expect(res.headers['Access-Control-Allow-Headers']).toContain(
      'Authorization'
    )
  })
})
