import { ApolloServer } from '@apollo/server'
import { gql } from 'graphql-tag'
import { createDataSources } from '../../../datasources'
import { singleResult } from '../../../test-utils/singleResult'
import { useTestDb } from '../../../test-utils/pg'
import { insertUser } from '../../../test-utils/users'
import { db } from '../../../postgres/db'
import { resolvers } from '../../resolvers'
import { typeDefs } from '../../typeDefs'
import { deleteAccountWith, type DeleteFirebaseUser } from './deleteAccount'

/* D.17: deleteAccount removes only the signed-in user's rows, in one transaction. */

jest.setTimeout(60000)
const sql = useTestDb()

interface ContextValue {
  headers: Record<string, string>
  dataSources: unknown
  user?: { _id: string }
}

const server = new ApolloServer<ContextValue>({ typeDefs, resolvers })
const DELETE = gql`
  mutation {
    deleteAccount
  }
`

const contextUser = (publicId: string) => ({
  _id: publicId,
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  pro: false,
  savedRecipes: [],
  numSavedRecipes: 0
})

const run = (user?: { _id: string }) =>
  server.executeOperation(
    { query: DELETE },
    {
      contextValue: {
        headers: {},
        dataSources: createDataSources(),
        ...(user ? { user } : {})
      }
    }
  )

const count = async (text: string, params: unknown[] = []) =>
  Number((await sql().query(text, params))[0]?.['n'])

/** Gives a user one row in every table that belongs to a user. */
const fillAccount = async (publicId: string) => {
  const [{ id }] = (await sql().query(
    'select id from users where public_id = $1',
    [publicId]
  )) as [{ id: number }]
  const [recipe] = await sql().query(
    "insert into recipes (name, picture_url) values ('Dahl', 'https://example.com/d.jpg') returning id"
  )
  await sql().query(
    'insert into saved_recipes (user_id, recipe_id, position) values ($1, $2, 0)',
    [id, recipe?.['id']]
  )
  await sql().query(
    'insert into tickets (user_id, recipe_id) values ($1, $2)',
    [id, recipe?.['id']]
  )
  await sql().query('insert into user_preferences (user_id) values ($1)', [id])
  await sql().query(
    "insert into inventory_items (user_id, name) values ($1, 'Milk')",
    [id]
  )
  await sql().query(
    "insert into meal_plan_entries (user_id, day, library_id) values ($1, '2026-12-25', 'dahl')",
    [id]
  )
  await sql().query(
    "insert into import_jobs (user_id, url) values ($1, 'https://example.com/r')",
    [id]
  )
  await sql().query(
    "insert into uploads (key, owner_public_id, content_type, data_base64, size_bytes) values ($1, $2, 'image/png', 'AA==', 1)",
    [`k-${publicId}`, publicId]
  )
  await sql().query(
    "insert into passkeys (credential_id, user_public_id, public_key) values ($1, $2, 'pk')",
    [`c-${publicId}`, publicId]
  )
  return id
}

const ownedRows = async (id: number, publicId: string) => {
  const tables: Array<[string, string, unknown]> = [
    ['users', 'id', id],
    ['saved_recipes', 'user_id', id],
    ['tickets', 'user_id', id],
    ['user_preferences', 'user_id', id],
    ['inventory_items', 'user_id', id],
    ['meal_plan_entries', 'user_id', id],
    ['import_jobs', 'user_id', id],
    ['uploads', 'owner_public_id', publicId],
    ['passkeys', 'user_public_id', publicId],
    ['household_members', 'user_id', id]
  ]
  const counts: Record<string, number> = {}
  for (const [table, column, value] of tables)
    counts[table] = await count(
      `select count(*)::int as n from ${table} where ${column} = $1`,
      [value]
    )
  return counts
}

describe('deleteAccount (D.17)', () => {
  it('refuses when nobody is signed in, and deletes nothing', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const result = singleResult(await run())
    expect(
      (result.errors?.[0]?.['extensions'] as { code?: string } | undefined)
        ?.code
    ).toBe('UNAUTHENTICATED')
    expect(
      await count('select count(*)::int as n from users where public_id = $1', [
        ada
      ])
    ).toBe(1)
  })

  it("deletes the signed-in user's rows in every table, and nobody else's", async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const bob = await insertUser({ email: 'bob@example.com' })
    const adaId = await fillAccount(ada)
    const bobId = await fillAccount(bob)

    const result = singleResult(await run(contextUser(ada)))
    expect(result.errors).toBeUndefined()
    expect(result.data).toEqual({ deleteAccount: true })

    expect(Object.values(await ownedRows(adaId, ada))).toEqual(
      Array(10).fill(0)
    )
    const bobRows = await ownedRows(bobId, bob)
    expect(bobRows).toEqual({
      users: 1,
      saved_recipes: 1,
      tickets: 1,
      user_preferences: 1,
      inventory_items: 1,
      meal_plan_entries: 1,
      import_jobs: 1,
      uploads: 1,
      passkeys: 1,
      household_members: 0
    })
    // shared recipes are not owned by anyone, so they stay
    expect(await count('select count(*)::int as n from recipes')).toBe(2)
  })

  it('removes a household left with no members, and keeps one that still has members', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const bob = await insertUser({ email: 'bob@example.com' })
    const carol = await insertUser({ email: 'carol@example.com' })
    const idOf = async (p: string) =>
      (
        await sql().query('select id from users where public_id = $1', [p])
      )[0]?.['id']
    const [alone] = await sql().query(
      "insert into households (invite_code) values ('AAAAAAAA') returning id"
    )
    const [shared] = await sql().query(
      "insert into households (invite_code) values ('BBBBBBBB') returning id"
    )
    await sql().query(
      'insert into household_members (household_id, user_id) values ($1, $2), ($3, $4), ($3, $5)',
      [
        alone?.['id'],
        await idOf(ada),
        shared?.['id'],
        await idOf(bob),
        await idOf(carol)
      ]
    )
    await sql().query(
      "insert into household_items (household_id, name, added_by) values ($1, 'Rice', $2), ($3, 'Tea', $4)",
      [alone?.['id'], await idOf(ada), shared?.['id'], await idOf(bob)]
    )

    singleResult(await run(contextUser(ada)))
    singleResult(await run(contextUser(bob)))

    const households = await sql().query(
      'select invite_code from households order by invite_code'
    )
    expect(households.map((h) => h['invite_code'])).toEqual(['BBBBBBBB'])
    const items = await sql().query(
      'select name, added_by from household_items'
    )
    expect(items).toEqual([{ name: 'Tea', added_by: null }])
  })

  it('returns false when the signed-in account no longer exists', async () => {
    const result = singleResult(await run(contextUser('0'.repeat(24))))
    expect(result.errors).toBeUndefined()
    expect(result.data).toEqual({ deleteAccount: false })
  })

  it('reports a database error instead of claiming the account was deleted', async () => {
    const failing = {
      transaction: () => Promise.reject(new Error('connection lost'))
    }
    await expect(
      deleteAccountWith(failing as never, 'a'.repeat(24), null)
    ).rejects.toThrow('connection lost')
  })

  it('deletes the Firebase Auth user when Firebase Admin is configured', async () => {
    const ada = await insertUser({
      email: 'ada@example.com',
      firebaseUid: 'firebase-ada'
    })
    const deleted: string[] = []
    const deleter: DeleteFirebaseUser = async (uid) => {
      deleted.push(uid)
    }
    expect(await deleteAccountWith(db(), ada, deleter)).toBe(true)
    expect(deleted).toEqual(['firebase-ada'])
  })

  it('does not call Firebase for an account without a Firebase uid', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    const deleter = jest.fn(async () => undefined)
    expect(await deleteAccountWith(db(), ada, deleter)).toBe(true)
    expect(deleter).not.toHaveBeenCalled()
  })

  it('still succeeds when Firebase is not configured, or its deletion fails', async () => {
    const ada = await insertUser({
      email: 'ada@example.com',
      firebaseUid: 'firebase-ada'
    })
    expect(await deleteAccountWith(db(), ada, null)).toBe(true)
    const bob = await insertUser({
      email: 'bob@example.com',
      firebaseUid: 'firebase-bob'
    })
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(
      await deleteAccountWith(db(), bob, () =>
        Promise.reject(new Error('firebase down'))
      )
    ).toBe(true)
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
    expect(await count('select count(*)::int as n from users')).toBe(0)
  })

  it('still succeeds when Firebase rejects with something that is not an Error', async () => {
    const ada = await insertUser({
      email: 'ada@example.com',
      firebaseUid: 'firebase-ada'
    })
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(
      await deleteAccountWith(db(), ada, () => Promise.reject('offline'))
    ).toBe(true)
    expect(warn).toHaveBeenCalledWith(expect.any(String), 'unknown error')
    warn.mockRestore()
  })

  it('rolls back every deletion when one statement fails', async () => {
    const ada = await insertUser({ email: 'ada@example.com' })
    await fillAccount(ada)
    await sql().exec(
      `create function d17_fail() returns trigger language plpgsql as $$ begin raise exception 'no'; end $$;
       create trigger d17_fail before delete on users for each row execute function d17_fail();`
    )
    try {
      const result = singleResult(await run(contextUser(ada)))
      expect(result.errors).toBeDefined()
      expect(
        await count('select count(*)::int as n from inventory_items')
      ).toBe(1)
    } finally {
      await sql().exec(
        'drop trigger d17_fail on users; drop function d17_fail();'
      )
    }
  })
})
