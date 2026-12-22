import { ApolloServer } from '@apollo/server'
import { gql } from 'graphql-tag'
import { createDataSources } from '../../../datasources'
import { singleResult } from '../../../test-utils/singleResult'
import { useTestDb } from '../../../test-utils/pg'
import { insertUser } from '../../../test-utils/users'
import { resolvers } from '../../resolvers'
import { typeDefs } from '../../typeDefs'

/* A.3 through GraphQL, on a real (in-process) Postgres: sign-in is required and households stay apart. */

jest.setTimeout(60000)
useTestDb()

interface ContextValue {
  headers: Record<string, string>
  dataSources: unknown
  user?: object
}

const server = new ApolloServer<ContextValue>({ typeDefs, resolvers })

const ITEM = '_id name ingredientId checked'

const CREATE = gql`
  mutation {
    createHousehold {
      _id
      inviteCode
      memberCount
    }
  }
`
const JOIN = gql`
  mutation Join($code: String!) {
    joinHousehold(code: $code) {
      _id
      inviteCode
      memberCount
    }
  }
`
const LEAVE = gql`
  mutation {
    leaveHousehold
  }
`
const GET = gql`
  query {
    getHousehold {
      _id
      inviteCode
      memberCount
    }
  }
`
const ITEMS = gql`query { getHouseholdItems { ${ITEM} } }`
const ADD = gql`
  mutation Add($name: String!, $ingredientId: String) {
    addHouseholdItem(name: $name, ingredientId: $ingredientId) { ${ITEM} }
  }
`
const CHECK = gql`
  mutation Check($itemId: ID!, $checked: Boolean!) {
    setHouseholdItemChecked(itemId: $itemId, checked: $checked) { ${ITEM} }
  }
`
const REMOVE = gql`
  mutation Remove($itemId: ID!) {
    removeHouseholdItem(itemId: $itemId)
  }
`

const as = async (email: string) => {
  const _id = await insertUser({ email })
  return { _id, firstName: 'Ada', lastName: 'L', email }
}

const run = async (
  query: ReturnType<typeof gql>,
  user: Awaited<ReturnType<typeof as>> | null,
  variables: Record<string, unknown> = {}
) =>
  singleResult(
    await server.executeOperation(
      { query, variables },
      {
        contextValue: {
          headers: {},
          dataSources: createDataSources(),
          ...(user === null ? {} : { user })
        }
      }
    )
  )

const field = (result: Awaited<ReturnType<typeof run>>, name: string) =>
  result.data?.[name]

describe('signed out', () => {
  it.each([
    ['getHousehold', GET, {}],
    ['getHouseholdItems', ITEMS, {}],
    ['createHousehold', CREATE, {}],
    ['joinHousehold', JOIN, { code: 'AAAAAAAA' }],
    ['leaveHousehold', LEAVE, {}],
    ['addHouseholdItem', ADD, { name: 'Milk' }],
    ['setHouseholdItemChecked', CHECK, { itemId: 'x', checked: true }],
    ['removeHouseholdItem', REMOVE, { itemId: 'x' }]
  ])('%s asks to log in', async (_name, query, variables) => {
    const result = await run(query, null, variables)
    expect(result.errors?.[0]?.['extensions']).toEqual(
      expect.objectContaining({ code: 'UNAUTHENTICATED' })
    )
  })
})

describe('signed in', () => {
  it('creates a household, shares its code, and two people share a list', async () => {
    const ada = await as('ada@example.com')
    const ben = await as('ben@example.com')
    expect(field(await run(GET, ada), 'getHousehold')).toBeNull()
    const created = field(await run(CREATE, ada), 'createHousehold')
    expect(created).toEqual({
      _id: expect.any(String),
      inviteCode: expect.any(String),
      memberCount: 1
    })
    const code = Reflect.get(Object(created), 'inviteCode')
    const joined = await run(JOIN, ben, { code })
    expect(field(joined, 'joinHousehold')).toEqual(
      expect.objectContaining({ memberCount: 2 })
    )
    const added = field(
      await run(ADD, ada, { name: 'Milk', ingredientId: 'milk' }),
      'addHouseholdItem'
    )
    expect(added).toEqual({
      _id: expect.any(String),
      name: 'Milk',
      ingredientId: 'milk',
      checked: false
    })
    const itemId = Reflect.get(Object(added), '_id')
    expect(field(await run(ITEMS, ben), 'getHouseholdItems')).toEqual([added])
    const ticked = await run(CHECK, ben, { itemId, checked: true })
    expect(field(ticked, 'setHouseholdItemChecked')).toEqual({
      ...Object(added),
      checked: true
    })
    expect(await run(REMOVE, ada, { itemId })).toEqual({
      data: { removeHouseholdItem: true }
    })
    expect(field(await run(ITEMS, ben), 'getHouseholdItems')).toEqual([])
    expect(await run(LEAVE, ben)).toEqual({ data: { leaveHousehold: true } })
    expect(field(await run(GET, ben), 'getHousehold')).toBeNull()
  })

  it('keeps another household out of the list', async () => {
    const ada = await as('ada@example.com')
    const cat = await as('cat@example.com')
    await run(CREATE, ada)
    await run(CREATE, cat)
    const added = field(
      await run(ADD, ada, { name: 'Milk' }),
      'addHouseholdItem'
    )
    const itemId = Reflect.get(Object(added), '_id')
    expect(field(await run(ITEMS, cat), 'getHouseholdItems')).toEqual([])
    const tick = await run(CHECK, cat, { itemId, checked: true })
    expect(tick.errors?.[0]?.['extensions']).toEqual(
      expect.objectContaining({ code: 'NOT_FOUND' })
    )
    const remove = await run(REMOVE, cat, { itemId })
    expect(remove.errors?.[0]?.['extensions']).toEqual(
      expect.objectContaining({ code: 'NOT_FOUND' })
    )
    expect(field(await run(ITEMS, ada), 'getHouseholdItems')).toHaveLength(1)
  })

  it('says why a bad code, a second household or a blank item is refused', async () => {
    const ada = await as('ada@example.com')
    const ben = await as('ben@example.com')
    await run(CREATE, ada)
    const other = field(await run(CREATE, ben), 'createHousehold')
    const code = Reflect.get(Object(other), 'inviteCode')
    expect(
      (await run(JOIN, ada, { code })).errors?.[0]?.['extensions']
    ).toEqual(expect.objectContaining({ code: 'CONFLICT' }))
    expect(
      (await run(JOIN, ada, { code: 'AAAAAAAA' })).errors?.[0]?.['extensions']
    ).toEqual(expect.objectContaining({ code: 'NOT_FOUND' }))
    expect(
      (await run(ADD, ada, { name: '  ' })).errors?.[0]?.['extensions']
    ).toEqual(expect.objectContaining({ code: 'BAD_USER_INPUT' }))
  })
})
