import { singleResult, withoutUser } from '../../../test-utils/singleResult'
import { ApolloServer } from '@apollo/server'
import { gql } from 'graphql-tag'
import { typeDefs } from '../../typeDefs'
import { resolvers } from '../../resolvers'
import '../../../utils/auth'

const mockCountUserSavedRecipes = jest.fn()
const mockUser = {
  _id: '64a92550c9acc32c05995a5f',
  firstName: 'pro',
  lastName: 'pro',
  email: 'pro@ingre.com',
  savedRecipes: ['67179523a5b4544355ebab56', '675440fe65ec6e62c95f5eaa'],
  pro: true,
  numSavedRecipes: 7,
  id: '64a92550c9acc32c05995a5f'
}

export const GET_NUM_SAVED_RECIPES = gql`
  query getNumSavedRecipes {
    getNumSavedRecipes
  }
`

interface ContextValue {
  headers: Record<string, string>
  dataSources: unknown
  user?: object
}

const createTestServer = () =>
  new ApolloServer<ContextValue>({ typeDefs, resolvers })

let testServer = createTestServer()

const contextValue = {
  headers: {},
  dataSources: {
    userApi: {
      countUserSavedRecipes: (e: unknown) => mockCountUserSavedRecipes(e)
    }
  },
  user: mockUser
}

describe('getNumSavedRecipes', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    jest.clearAllMocks()
  })

  it('should get number of saved recipes via countUserSavedRecipes', async () => {
    mockCountUserSavedRecipes.mockResolvedValueOnce(2)

    const result = await testServer.executeOperation(
      { query: GET_NUM_SAVED_RECIPES },
      { contextValue }
    )

    const { errors, data = {} } = singleResult(result)

    expect(errors).toBeUndefined()
    expect(data?.['getNumSavedRecipes']).toStrictEqual(2)
    expect(mockCountUserSavedRecipes).toHaveBeenCalledWith({
      id: mockUser._id
    })
  })

  it('should throw an error if context user is null', async () => {
    mockCountUserSavedRecipes.mockResolvedValueOnce(7)

    const result = await testServer.executeOperation(
      { query: GET_NUM_SAVED_RECIPES },
      { contextValue: withoutUser(contextValue) }
    )
    const { errors, data = {} } = singleResult(result)

    expect(errors?.[0]?.message).toBe('Not logged in!')
    expect(data).toBeNull()
  })

  it('should throw an error if no user is found', async () => {
    mockCountUserSavedRecipes.mockResolvedValueOnce(null)

    const result = await testServer.executeOperation(
      { query: GET_NUM_SAVED_RECIPES },
      { contextValue }
    )
    const { errors, data = {} } = singleResult(result)

    expect(errors?.[0]?.message).toBe('Could not find user')
    expect(data).toBeNull()
  })
})
