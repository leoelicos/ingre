import { PGlite } from '@electric-sql/pglite'
import { listMigrations, migrate } from './migrate'
import { fromPglite, readString, type SqlClient } from './sql'
import { postgresRlsEnabled, withRlsBypass, withUserRls } from './rls'

jest.setTimeout(60000)

/** The non-superuser role the isolation checks run as, so RLS really applies. */
const APP_ROLE = 'ingre_rls_test'
const USER_TABLES = ['users', 'saved_recipes', 'tickets', 'user_preferences']

interface Fixture {
  db: SqlClient
  raw: PGlite
  a: string
  b: string
  recipe: string
}

const setup = async (): Promise<Fixture> => {
  const raw = new PGlite()
  const db = fromPglite(raw)
  await migrate(db, listMigrations())
  const ids = await db.query(
    'insert into users (email, first_name, last_name) values (' +
      String.fromCharCode(39) +
      'a@example.com' +
      String.fromCharCode(39) +
      ', ' +
      String.fromCharCode(39) +
      'A' +
      String.fromCharCode(39) +
      ', ' +
      String.fromCharCode(39) +
      'A' +
      String.fromCharCode(39) +
      '), (' +
      String.fromCharCode(39) +
      'b@example.com' +
      String.fromCharCode(39) +
      ', ' +
      String.fromCharCode(39) +
      'B' +
      String.fromCharCode(39) +
      ', ' +
      String.fromCharCode(39) +
      'B' +
      String.fromCharCode(39) +
      ') returning id'
  )
  const [recipe] = await db.query(
    'insert into recipes (name, picture_url) values (' +
      String.fromCharCode(39) +
      'Soup' +
      String.fromCharCode(39) +
      ', ' +
      String.fromCharCode(39) +
      'p' +
      String.fromCharCode(39) +
      ') returning id'
  )
  const a = String(ids[0]?.['id'])
  const b = String(ids[1]?.['id'])
  const recipeId = String(recipe?.['id'])
  for (const user of [a, b]) {
    await db.query(
      'insert into saved_recipes (user_id, recipe_id, position) values ($1, $2, 0)',
      [user, recipeId]
    )
    await db.query('insert into tickets (user_id, recipe_id) values ($1, $2)', [
      user,
      recipeId
    ])
    await db.query('insert into user_preferences (user_id) values ($1)', [user])
  }
  await db.exec(
    'create role ' +
      APP_ROLE +
      ' nosuperuser nobypassrls;' +
      ' grant usage on schema public to ' +
      APP_ROLE +
      ';' +
      ' grant select, insert, update, delete on all tables in schema public to ' +
      APP_ROLE +
      ';'
  )
  return { db, raw, a, b, recipe: recipeId }
}

const becomeAppRole = (tx: SqlClient) => tx.exec('set local role ' + APP_ROLE)

const visible = async (tx: SqlClient) => {
  const counts: Record<string, number> = {}
  for (const table of USER_TABLES) {
    const [row] = await tx.query('select count(*)::int as n from ' + table)
    counts[table] = Number(row?.['n'])
  }
  return counts
}

const owners = async (tx: SqlClient, table: string) =>
  (
    await tx.query(
      'select distinct ' +
        (table === 'users' ? 'id' : 'user_id') +
        ' as owner from ' +
        table
    )
  ).map((row) => String(row['owner']))

describe('0011_rls_policies', () => {
  it('is listed after the earlier migrations', () => {
    expect(listMigrations().map(({ name }) => name)).toContain(
      '0011_rls_policies.sql'
    )
  })

  it('enables and forces row-level security on every user-scoped table', async () => {
    const fx = await setup()
    const rows = await fx.db.query(
      'select relname, relrowsecurity, relforcerowsecurity from pg_class where relname = any($1::text[]) order by relname',
      [USER_TABLES]
    )
    expect(rows.map((row) => readString(row, 'relname'))).toEqual(
      [...USER_TABLES].sort()
    )
    for (const row of rows) {
      expect(row['relrowsecurity']).toBe(true)
      expect(row['relforcerowsecurity']).toBe(true)
    }
    await fx.raw.close()
  })
})

describe('row-level security isolation', () => {
  let fx: Fixture
  beforeEach(async () => {
    fx = await setup()
  })
  afterEach(async () => {
    await fx.raw.close()
  })

  it('lets user A read only user A rows', async () => {
    const seen = await withUserRls(fx.db, fx.a, async (tx) => {
      await becomeAppRole(tx)
      const result: Record<string, string[]> = {}
      for (const table of USER_TABLES) result[table] = await owners(tx, table)
      return result
    })
    for (const table of USER_TABLES) expect(seen[table]).toEqual([fx.a])
  })

  it('lets user A write their own rows', async () => {
    const state = await withUserRls(fx.db, fx.a, async (tx) => {
      await becomeAppRole(tx)
      await tx.query(
        'insert into user_preferences (user_id) values ($1) on conflict do nothing',
        [fx.a]
      )
      await tx.query('update tickets set state = $1 where user_id = $2', [
        'done',
        fx.a
      ])
      const [row] = await tx.query(
        'select state from tickets where user_id = $1',
        [fx.a]
      )
      return row?.['state']
    })
    expect(state).toBe('done')
  })

  it('stops user B from seeing, changing, deleting or adding user A rows', async () => {
    await withUserRls(fx.db, fx.b, async (tx) => {
      await becomeAppRole(tx)
      expect(
        await tx.query(
          'update tickets set state = $1 where user_id = $2 returning id',
          ['done', fx.a]
        )
      ).toEqual([])
      expect(
        await tx.query(
          'delete from saved_recipes where user_id = $1 returning user_id',
          [fx.a]
        )
      ).toEqual([])
      expect(
        await tx.query(
          'update users set first_name = $1 where id = $2 returning id',
          ['X', fx.a]
        )
      ).toEqual([])
      await expect(
        tx.query('insert into tickets (user_id, recipe_id) values ($1, $2)', [
          fx.a,
          fx.recipe
        ])
      ).rejects.toThrow(/row-level security/)
    })
    const after = await withRlsBypass(fx.db, async (tx) => {
      const [ticket] = await tx.query(
        'select state from tickets where user_id = $1',
        [fx.a]
      )
      const [saved] = await tx.query(
        'select count(*)::int as n from saved_recipes where user_id = $1',
        [fx.a]
      )
      return { state: ticket?.['state'], saved: Number(saved?.['n']) }
    })
    expect(after).toEqual({ state: 'open', saved: 1 })
  })

  it('shows no user rows when app.current_user_id is unset', async () => {
    const counts = await fx.db.transaction(async (tx) => {
      await becomeAppRole(tx)
      await tx.query(
        'select set_config(' +
          String.fromCharCode(39) +
          'app.rls_enforce' +
          String.fromCharCode(39) +
          ', ' +
          String.fromCharCode(39) +
          'on' +
          String.fromCharCode(39) +
          ', true)'
      )
      return visible(tx)
    })
    expect(counts).toEqual({
      users: 0,
      saved_recipes: 0,
      tickets: 0,
      user_preferences: 0
    })
  })

  it('keeps login and seeding working through the bypass helper', async () => {
    const counts = await withRlsBypass(fx.db, async (tx) => {
      await becomeAppRole(tx)
      return visible(tx)
    })
    expect(counts).toEqual({
      users: 2,
      saved_recipes: 2,
      tickets: 2,
      user_preferences: 2
    })
  })

  it('leaves existing queries unchanged while POSTGRES_RLS is off', async () => {
    const counts = await fx.db.transaction(async (tx) => {
      await becomeAppRole(tx)
      return visible(tx)
    })
    expect(counts['users']).toBe(2)
  })
})

describe('postgresRlsEnabled', () => {
  it('is on only for POSTGRES_RLS=on', () => {
    expect(postgresRlsEnabled({ POSTGRES_RLS: 'on' })).toBe(true)
    expect(postgresRlsEnabled({ POSTGRES_RLS: 'off' })).toBe(false)
    expect(postgresRlsEnabled({})).toBe(false)
    const before = process.env['POSTGRES_RLS']
    delete process.env['POSTGRES_RLS']
    expect(postgresRlsEnabled()).toBe(false)
    if (before !== undefined) process.env['POSTGRES_RLS'] = before
  })
})

describe('extended RLS policies (0014)', () => {
  const EXTENDED_TABLES = [
    'inventory_items',
    'meal_plan_entries',
    'import_jobs',
    'uploads',
    'passkeys',
    'household_members',
    'household_items'
  ]

  it('isolates inventory, meal plan, import jobs, uploads, passkeys and households per user', async () => {
    const raw = new PGlite()
    const db = fromPglite(raw)
    try {
      await migrate(db, listMigrations())
      const users = await db.query(
        "insert into users (email, first_name, last_name) values ('u1@example.com','U','1'), ('u2@example.com','U','2') returning id, public_id"
      )
      const u1Id = String(users[0]?.['id'])
      const u1Pub = String(users[0]?.['public_id'])
      const u2Id = String(users[1]?.['id'])
      const u2Pub = String(users[1]?.['public_id'])

      for (const [uid, pub, code] of [
        [u1Id, u1Pub, 'ABCDEFGH'],
        [u2Id, u2Pub, 'JKLMNPQR']
      ] as const) {
        await db.query(
          'insert into inventory_items (user_id, name, quantity) values ($1, $2, 1)',
          [uid, 'Milk']
        )
        await db.query(
          "insert into meal_plan_entries (user_id, day, library_id) values ($1, '2026-12-22', 'lib-1')",
          [uid]
        )
        await db.query(
          "insert into import_jobs (user_id, url) values ($1, 'https://example.com/r')",
          [uid]
        )
        await db.query(
          "insert into uploads (key, owner_public_id, content_type, data_base64, size_bytes) values ($1, $2, 'text/plain', 'YQ==', 1)",
          ['key-' + pub, pub]
        )
        await db.query(
          "insert into passkeys (credential_id, user_public_id, public_key) values ($1, $2, 'pk')",
          ['cred-' + pub, pub]
        )
        const [hh] = await db.query(
          'insert into households (invite_code) values ($1) returning id',
          [code]
        )
        await db.query(
          'insert into household_members (household_id, user_id) values ($1, $2)',
          [hh?.['id'], uid]
        )
        await db.query(
          'insert into household_items (household_id, name, added_by) values ($1, $2, $3)',
          [hh?.['id'], 'Bread', uid]
        )
      }

      await db.exec(
        'create role ingre_rls_ext nosuperuser nobypassrls;' +
          ' grant usage on schema public to ingre_rls_ext;' +
          ' grant select, insert, update, delete on all tables in schema public to ingre_rls_ext;'
      )

      const countsFor = async (userId: string) =>
        withUserRls(db, userId, async (tx) => {
          await tx.exec('set local role ingre_rls_ext')
          const out: Record<string, number> = {}
          for (const table of EXTENDED_TABLES) {
            const [row] = await tx.query(
              'select count(*)::int as n from ' + table
            )
            out[table] = Number(row?.['n'])
          }
          return out
        })

      expect(await countsFor(u1Id)).toEqual({
        inventory_items: 1,
        meal_plan_entries: 1,
        import_jobs: 1,
        uploads: 1,
        passkeys: 1,
        household_members: 1,
        household_items: 1
      })
      expect(await countsFor(u2Id)).toEqual({
        inventory_items: 1,
        meal_plan_entries: 1,
        import_jobs: 1,
        uploads: 1,
        passkeys: 1,
        household_members: 1,
        household_items: 1
      })
    } finally {
      await raw.close()
    }
  })
})
