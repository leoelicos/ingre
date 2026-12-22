import { ApolloServer } from '@apollo/server'
import { db } from '../../../postgres/db'
import { typeDefs } from '../../typeDefs'
import { resolvers } from '../../resolvers'
import { useTestDb } from '../../../test-utils/pg'
import { insertUser } from '../../../test-utils/users'
import type { MyContext } from '../../types'

/*
 * B.10: object storage for images and imports, as small base64 objects in Postgres.
 * Only when OBJECT_STORAGE=on. Storage is mocked in the resolver tests.
 */

useTestDb()

const PNG = Buffer.from('small png bytes').toString('base64')

interface Storage {
  put(object: {
    key: string
    ownerId: string
    contentType: string
    dataBase64: string
    size: number
  }): Promise<void>
  get(
    key: string,
    ownerId: string
  ): Promise<{
    key: string
    contentType: string
    dataBase64: string
    size: number
  } | null>
}

const mockStorage = (): jest.Mocked<Storage> => {
  const data = new Map<
    string,
    {
      key: string
      ownerId: string
      contentType: string
      dataBase64: string
      size: number
    }
  >()
  return {
    put: jest.fn(async (object) => {
      data.set(object.key, object)
    }),
    get: jest.fn(async (key, ownerId) => {
      const found = data.get(key)
      return found && found.ownerId === ownerId ? found : null
    })
  }
}

const user = (id: string) =>
  ({
    _id: id,
    firstName: 'A',
    lastName: 'B',
    email: id + '@example.com',
    pro: false,
    savedRecipes: []
  }) as unknown as MyContext['user']

const server = new ApolloServer<MyContext>({
  typeDefs,
  resolvers: resolvers as never
})

const run = async (
  query: string,
  variables: Record<string, unknown>,
  context: Partial<MyContext>
) => {
  const result = await server.executeOperation(
    { query, variables },
    {
      contextValue: {
        dataSources: {} as MyContext['dataSources'],
        ...context
      } as MyContext
    }
  )
  if (result.body.kind !== 'single') throw new Error('incremental')
  return result.body.singleResult
}

const UPLOAD = `mutation ($input: UploadInput!) {
  uploadFile(input: $input) { key url contentType size }
}`
const GET =
  'query ($key: ID!) { upload(key: $key) { key url contentType size } }'

describe('B.10 object storage', () => {
  const original = process.env['OBJECT_STORAGE']
  beforeEach(() => {
    process.env['OBJECT_STORAGE'] = 'on'
  })
  afterEach(() => {
    if (original === undefined) delete process.env['OBJECT_STORAGE']
    else process.env['OBJECT_STORAGE'] = original
  })

  describe('resolvers with mock storage', () => {
    it('stores the upload and returns its key and an accessible data URL', async () => {
      const storage = mockStorage()
      const result = await run(
        UPLOAD,
        { input: { contentType: 'image/png', dataBase64: PNG } },
        {
          user: user('a1a1a1a1a1a1a1a1a1a1a1a1'),
          storage
        } as Partial<MyContext>
      )
      expect(result.errors).toBeUndefined()
      const upload = result.data?.['uploadFile'] as {
        key: string
        url: string
        contentType: string
        size: number
      }
      expect(upload.key).toMatch(/^[0-9a-f-]{36}$/)
      expect(upload.url).toBe('data:image/png;base64,' + PNG)
      expect(upload.contentType).toBe('image/png')
      expect(upload.size).toBe(Buffer.from(PNG, 'base64').length)
      expect(storage.put).toHaveBeenCalledWith({
        key: upload.key,
        ownerId: 'a1a1a1a1a1a1a1a1a1a1a1a1',
        contentType: 'image/png',
        dataBase64: PNG,
        size: upload.size
      })
    })

    it('reads an upload back by key', async () => {
      const storage = mockStorage()
      const context = {
        user: user('a1a1a1a1a1a1a1a1a1a1a1a1'),
        storage
      } as Partial<MyContext>
      const created = await run(
        UPLOAD,
        { input: { contentType: 'text/plain', dataBase64: PNG } },
        context
      )
      const key = (created.data?.['uploadFile'] as { key: string }).key
      const read = await run(GET, { key }, context)
      expect(read.errors).toBeUndefined()
      expect(read.data?.['upload']).toEqual({
        key,
        url: 'data:text/plain;base64,' + PNG,
        contentType: 'text/plain',
        size: Buffer.from(PNG, 'base64').length
      })
      const other = await run(GET, { key }, {
        user: user('b2b2b2b2b2b2b2b2b2b2b2b2'),
        storage
      } as Partial<MyContext>)
      expect(other.errors?.[0]?.extensions?.['code']).toBe('NOT_FOUND')
    })

    it('refuses when the flag is off', async () => {
      delete process.env['OBJECT_STORAGE']
      const result = await run(
        UPLOAD,
        { input: { contentType: 'image/png', dataBase64: PNG } },
        {
          user: user('a1a1a1a1a1a1a1a1a1a1a1a1'),
          storage: mockStorage()
        } as Partial<MyContext>
      )
      expect(result.errors?.[0]?.message).toMatch(/OBJECT_STORAGE/)
      const read = await run(GET, { key: 'x' }, {
        user: user('a1a1a1a1a1a1a1a1a1a1a1a1'),
        storage: mockStorage()
      } as Partial<MyContext>)
      expect(read.errors?.[0]?.message).toMatch(/OBJECT_STORAGE/)
    })

    it('requires a signed-in user', async () => {
      const result = await run(
        UPLOAD,
        { input: { contentType: 'image/png', dataBase64: PNG } },
        { storage: mockStorage() } as Partial<MyContext>
      )
      expect(result.errors?.[0]?.extensions?.['code']).toBe('UNAUTHENTICATED')
    })

    it('rejects a content type that is not allowed', async () => {
      const result = await run(
        UPLOAD,
        { input: { contentType: 'text/html', dataBase64: PNG } },
        {
          user: user('a1a1a1a1a1a1a1a1a1a1a1a1'),
          storage: mockStorage()
        } as Partial<MyContext>
      )
      expect(result.errors?.[0]?.extensions?.['code']).toBe('BAD_USER_INPUT')
    })

    it('rejects data that is not base64, and empty data', async () => {
      for (const dataBase64 of ['not base64!!', '']) {
        const result = await run(
          UPLOAD,
          { input: { contentType: 'image/png', dataBase64 } },
          {
            user: user('a1a1a1a1a1a1a1a1a1a1a1a1'),
            storage: mockStorage()
          } as Partial<MyContext>
        )
        expect(result.errors?.[0]?.extensions?.['code']).toBe('BAD_USER_INPUT')
      }
    })

    it('rejects files over 1 MB', async () => {
      const big = Buffer.alloc(1024 * 1024 + 1).toString('base64')
      const result = await run(
        UPLOAD,
        { input: { contentType: 'image/jpeg', dataBase64: big } },
        {
          user: user('a1a1a1a1a1a1a1a1a1a1a1a1'),
          storage: mockStorage()
        } as Partial<MyContext>
      )
      expect(result.errors?.[0]?.extensions?.['code']).toBe('BAD_USER_INPUT')
    })
  })

  describe('Postgres storage (default)', () => {
    it('stores the key, owner, type and data in the uploads table', async () => {
      await insertUser({
        publicId: 'a1a1a1a1a1a1a1a1a1a1a1a1',
        email: 'u1@example.com'
      })
      const result = await run(
        UPLOAD,
        { input: { contentType: 'image/webp', dataBase64: PNG } },
        { user: user('a1a1a1a1a1a1a1a1a1a1a1a1')! }
      )
      expect(result.errors).toBeUndefined()
      const key = (result.data?.['uploadFile'] as { key: string }).key
      const rows = await db().query(
        'select key, owner_public_id, content_type, data_base64 from uploads'
      )
      expect(rows).toEqual([
        {
          key,
          owner_public_id: 'a1a1a1a1a1a1a1a1a1a1a1a1',
          content_type: 'image/webp',
          data_base64: PNG
        }
      ])
      const read = await run(
        GET,
        { key },
        { user: user('a1a1a1a1a1a1a1a1a1a1a1a1')! }
      )
      const missing = await run(
        GET,
        { key: 'nope' },
        { user: user('a1a1a1a1a1a1a1a1a1a1a1a1')! }
      )
      expect(missing.errors?.[0]?.extensions?.['code']).toBe('NOT_FOUND')
      expect((read.data?.['upload'] as { url: string }).url).toBe(
        'data:image/webp;base64,' + PNG
      )
    })
  })
})
