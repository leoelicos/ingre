import { ApolloServer } from '@apollo/server'
import { gql } from 'graphql-tag'
import { createDataSources } from '../../../datasources'
import { useTestDb } from '../../../test-utils/pg'
import {
  isRecord,
  singleResult,
  withoutUser,
  type SingleResult
} from '../../../test-utils/singleResult'
import { insertUser } from '../../../test-utils/users'
import { resolvers } from '../../resolvers'
import type { MyContext } from '../../types'
import { typeDefs } from '../../typeDefs'

jest.setTimeout(60000)
useTestDb()

const FIELDS = '_id name ingredientId quantity unit expiresAt location'
const LIST = gql`
  query {
    inventoryItems {
      ${FIELDS}
    }
  }
`
const ADD = gql`
  mutation Add($items: [InventoryItemInput!]!) {
    addInventoryItems(items: $items) {
      ${FIELDS}
    }
  }
`
const UPDATE = gql`
  mutation Update($_id: ID!, $input: InventoryItemInput!) {
    updateInventoryItem(_id: $_id, input: $input) {
      ${FIELDS}
    }
  }
`
const REMOVE = gql`
  mutation Remove($_id: ID!) {
    removeInventoryItem(_id: $_id)
  }
`

const server = new ApolloServer<MyContext>({ typeDefs, resolvers })

const contextFor = async (email: string): Promise<MyContext> => ({
  dataSources: createDataSources(),
  user: {
    _id: await insertUser({ email }),
    firstName: 'Ada',
    lastName: 'Lovelace',
    email,
    pro: false,
    savedRecipes: [],
    numSavedRecipes: 0
  }
})

const run = async (
  query: typeof LIST,
  contextValue: MyContext,
  variables: Record<string, unknown> = {}
) =>
  singleResult(
    await server.executeOperation({ query, variables }, { contextValue })
  )

const codeOf = ({ errors }: SingleResult) => {
  const extensions = errors?.[0]?.['extensions']
  return isRecord(extensions) ? extensions['code'] : undefined
}

const listed = async (ctx: MyContext) => (await run(LIST, ctx)).data

const milk = {
  name: 'Milk',
  quantity: 2,
  unit: 'L',
  expiresAt: '2026-12-31',
  location: 'Fridge'
}
const savedMilk = { _id: expect.any(String), ingredientId: null, ...milk }

describe('inventory resolvers (B.12)', () => {
  it('adds, lists, updates and removes an item', async () => {
    const ctx = await contextFor('ada@example.com')
    const added = await run(ADD, ctx, { items: [milk] })
    expect(added.errors).toBeUndefined()
    expect(added.data).toEqual({ addInventoryItems: [savedMilk] })
    expect(await listed(ctx)).toEqual({ inventoryItems: [savedMilk] })

    const id = isRecord(added.data)
      ? (added.data['addInventoryItems'] as unknown as { _id: string }[])[0]
          ?._id
      : undefined
    const edited = {
      _id: id,
      name: 'Milk',
      ingredientId: null,
      quantity: 1,
      unit: null,
      expiresAt: null,
      location: 'Pantry'
    }
    const updated = await run(UPDATE, ctx, {
      _id: id,
      input: { name: 'Milk', quantity: 1, location: 'Pantry' }
    })
    expect(updated.data).toEqual({ updateInventoryItem: edited })
    expect(await listed(ctx)).toEqual({ inventoryItems: [edited] })

    expect((await run(REMOVE, ctx, { _id: id })).data).toEqual({
      removeInventoryItem: true
    })
    expect(await listed(ctx)).toEqual({ inventoryItems: [] })
  })

  it('needs a signed-in user for every operation', async () => {
    const ctx = withoutUser(await contextFor('ada@example.com'))
    const operations: [typeof LIST, Record<string, unknown>][] = [
      [LIST, {}],
      [ADD, { items: [milk] }],
      [UPDATE, { _id: 'a', input: milk }],
      [REMOVE, { _id: 'a' }]
    ]
    for (const [query, variables] of operations) {
      const result = await run(query, ctx, variables)
      expect(result.errors?.[0]?.message).toBe('Not logged in!')
    }
  })

  it('never shows or changes items of another user', async () => {
    const ada = await contextFor('ada@example.com')
    const bob = await contextFor('bob@example.com')
    await run(ADD, ada, { items: [milk] })
    const [item] = (await ada.dataSources.inventoryApi.listItems({
      userId: ada.user?._id ?? ''
    })) as { _id: string }[]
    expect(await listed(bob)).toEqual({ inventoryItems: [] })
    const removed = await run(REMOVE, bob, { _id: item?._id })
    expect(codeOf(removed)).toBe('NOT_FOUND')
    const updated = await run(UPDATE, bob, { _id: item?._id, input: milk })
    expect(codeOf(updated)).toBe('NOT_FOUND')
    expect(await listed(ada)).toEqual({ inventoryItems: [savedMilk] })
  })

  it('rejects an invalid item and an oversized batch', async () => {
    const ctx = await contextFor('ada@example.com')
    const bad = await run(ADD, ctx, { items: [{ ...milk, quantity: 0 }] })
    expect(codeOf(bad)).toBe('BAD_USER_INPUT')
    const batch = Array.from({ length: 101 }, () => milk)
    expect(codeOf(await run(ADD, ctx, { items: batch }))).toBe('BAD_USER_INPUT')
    expect((await run(ADD, ctx, { items: [] })).data).toEqual({
      addInventoryItems: []
    })
    expect(await listed(ctx)).toEqual({ inventoryItems: [] })
  })
})
