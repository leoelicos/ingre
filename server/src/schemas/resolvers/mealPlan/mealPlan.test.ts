import { ApolloServer } from '@apollo/server'
import { gql } from 'graphql-tag'
import { singleResult, withoutUser } from '../../../test-utils/singleResult'
import { resolvers } from '../../resolvers'
import { typeDefs } from '../../typeDefs'
import '../../../utils/auth'

const mockGet = jest.fn()
const mockAdd = jest.fn()
const mockMove = jest.fn()
const mockRemove = jest.fn()

const ENTRY = {
  _id: '67179523a5b4544355ebab56',
  day: '2026-12-16',
  libraryId: 'dahl'
}
const USER = '64a92550c9acc32c05995a5f'

const GET = gql`
  query Plan($from: String!, $to: String!) {
    getMealPlan(from: $from, to: $to) {
      _id
      day
      libraryId
    }
  }
`
const ADD = gql`
  mutation Add($day: String!, $libraryId: String!) {
    addMealPlanEntry(day: $day, libraryId: $libraryId) {
      _id
      day
      libraryId
    }
  }
`
const MOVE = gql`
  mutation Move($id: ID!, $day: String!) {
    moveMealPlanEntry(_id: $id, day: $day) {
      _id
      day
      libraryId
    }
  }
`
const REMOVE = gql`
  mutation Remove($id: ID!) {
    removeMealPlanEntry(_id: $id)
  }
`

interface ContextValue {
  headers: Record<string, string>
  dataSources: unknown
  user?: object
}

const contextValue = {
  headers: {},
  dataSources: {
    mealPlanApi: {
      getEntries: (e: unknown) => mockGet(e),
      addEntry: (e: unknown) => mockAdd(e),
      moveEntry: (e: unknown) => mockMove(e),
      removeEntry: (e: unknown) => mockRemove(e)
    }
  },
  user: { _id: USER, email: 'ada@example.com' }
}

const server = new ApolloServer<ContextValue>({ typeDefs, resolvers })
const run = (
  query: unknown,
  variables: Record<string, unknown>,
  ctx = contextValue
) =>
  server.executeOperation(
    { query: query as never, variables },
    { contextValue: ctx }
  )

describe('meal plan resolvers', () => {
  beforeEach(() => jest.resetAllMocks())

  it('reads a range for the signed-in user', async () => {
    mockGet.mockResolvedValueOnce([ENTRY])
    const { errors, data } = singleResult(
      await run(GET, { from: '2026-12-14', to: '2026-12-20' })
    )
    expect(errors).toBeUndefined()
    expect(data?.['getMealPlan']).toEqual([ENTRY])
    expect(mockGet).toHaveBeenCalledWith({
      userId: USER,
      from: '2026-12-14',
      to: '2026-12-20'
    })
  })

  it('adds, moves and removes entries for the signed-in user', async () => {
    mockAdd.mockResolvedValueOnce(ENTRY)
    mockMove.mockResolvedValueOnce({ ...ENTRY, day: '2026-12-17' })
    mockRemove.mockResolvedValueOnce(undefined)
    const added = singleResult(
      await run(ADD, { day: '2026-12-16', libraryId: 'dahl' })
    )
    expect(added.data?.['addMealPlanEntry']).toEqual(ENTRY)
    expect(mockAdd).toHaveBeenCalledWith({
      userId: USER,
      day: '2026-12-16',
      libraryId: 'dahl'
    })
    const moved = singleResult(
      await run(MOVE, { id: ENTRY._id, day: '2026-12-17' })
    )
    expect(moved.data?.['moveMealPlanEntry']).toEqual({
      ...ENTRY,
      day: '2026-12-17'
    })
    expect(mockMove).toHaveBeenCalledWith({
      userId: USER,
      entryId: ENTRY._id,
      day: '2026-12-17'
    })
    const removed = singleResult(await run(REMOVE, { id: ENTRY._id }))
    expect(removed.data?.['removeMealPlanEntry']).toBe(true)
    expect(mockRemove).toHaveBeenCalledWith({
      userId: USER,
      entryId: ENTRY._id
    })
  })

  it('needs a signed-in user for every operation', async () => {
    const out = withoutUser(contextValue)
    const cases: [unknown, Record<string, unknown>][] = [
      [GET, { from: 'a', to: 'b' }],
      [ADD, { day: 'a', libraryId: 'b' }],
      [MOVE, { id: '1', day: 'a' }],
      [REMOVE, { id: '1' }]
    ]
    for (const [query, variables] of cases) {
      const { errors } = singleResult(await run(query, variables, out as never))
      expect(errors?.[0]?.message).toBe('Not logged in!')
    }
    expect(mockGet).not.toHaveBeenCalled()
    expect(mockAdd).not.toHaveBeenCalled()
  })
})
