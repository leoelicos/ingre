import { ApolloServer } from '@apollo/server'
import { gql } from 'graphql-tag'
import { singleResult, withoutUser } from '../../../test-utils/singleResult'
import { resolvers } from '../../resolvers'
import { typeDefs } from '../../typeDefs'
import '../../../utils/auth'

const mockSearch = jest.fn()

const RECIPE = {
  _id: '67179523a5b4544355ebab56',
  name: 'Chicken cacciatore',
  portions: 4,
  ingredients: [
    {
      _id: '67179523a5b4544355ebab56:0',
      category: { _id: '1', name: 'Meat' },
      measure: 'unit',
      name: 'Chicken thighs',
      quantity: 1
    }
  ],
  picture_url: 'www.example.com',
  customisations: []
}

export const SEARCH_RECIPES = gql`
  query SearchRecipes($query: String!, $limit: Int) {
    searchRecipes(query: $query, limit: $limit) {
      _id
      name
      ingredients {
        name
      }
    }
  }
`

const contextValue = {
  headers: {},
  dataSources: {
    recipeApi: { searchSavedRecipes: (e: unknown) => mockSearch(e) }
  },
  user: {
    _id: '64a92550c9acc32c05995a5f',
    email: 'pro@ingre.com'
  }
}

interface ContextValue {
  headers: Record<string, string>
  dataSources: unknown
  user?: object
}

const server = new ApolloServer<ContextValue>({ typeDefs, resolvers })

describe('searchRecipes', () => {
  beforeEach(() => jest.resetAllMocks())

  it('searches the signed-in user’s saved recipes with the query', async () => {
    mockSearch.mockResolvedValueOnce([RECIPE])
    const result = await server.executeOperation(
      { query: SEARCH_RECIPES, variables: { query: 'chicken tomatoes' } },
      { contextValue }
    )
    const { errors, data } = singleResult(result)
    expect(errors).toBeUndefined()
    expect(data?.['searchRecipes']).toEqual([
      {
        _id: RECIPE._id,
        name: 'Chicken cacciatore',
        ingredients: [{ name: 'Chicken thighs' }]
      }
    ])
    expect(mockSearch).toHaveBeenCalledWith({
      userId: '64a92550c9acc32c05995a5f',
      query: 'chicken tomatoes'
    })
  })

  it('passes a limit when one is given', async () => {
    mockSearch.mockResolvedValueOnce([])
    await server.executeOperation(
      { query: SEARCH_RECIPES, variables: { query: 'x', limit: 5 } },
      { contextValue }
    )
    expect(mockSearch).toHaveBeenCalledWith({
      userId: '64a92550c9acc32c05995a5f',
      query: 'x',
      limit: 5
    })
  })

  it('needs a signed-in user', async () => {
    const result = await server.executeOperation(
      { query: SEARCH_RECIPES, variables: { query: 'chicken' } },
      { contextValue: withoutUser(contextValue) }
    )
    const { errors, data } = singleResult(result)
    expect(errors?.[0]?.message).toBe('Not logged in!')
    expect(data).toBeNull()
    expect(mockSearch).not.toHaveBeenCalled()
  })
})
