import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ApolloServer } from '@apollo/server'
import { gql } from 'graphql-tag'
import { createDataSources } from '../../../datasources'
import { ImportApi } from '../../../datasources/importJob'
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

const dahl = readFileSync(
  join(__dirname, '../../../utils/recipeImport/fixtures/dahl.html'),
  'utf8'
)
const URL_A = 'https://example.com/dahl'

const IMPORT = gql`
  mutation Import($url: String!) {
    importRecipe(url: $url) {
      _id
      url
      status
      error
      draft {
        name
      }
    }
  }
`
const JOB = gql`
  query Job($id: ID!) {
    importJob(_id: $id) {
      _id
      status
      error
      draft {
        name
        portions
        sourceUrl
        steps
        ingredients {
          name
          quantity
          measure
        }
      }
    }
  }
`

const server = new ApolloServer<MyContext>({ typeDefs, resolvers })
const work: Array<() => Promise<void>> = []

const contextFor = async (email: string): Promise<MyContext> => ({
  dataSources: {
    ...createDataSources(),
    importApi: new ImportApi({
      fetch: async () => dahl,
      schedule: (job) => void work.push(job)
    })
  },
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
  query: typeof IMPORT,
  contextValue: MyContext,
  variables: Record<string, unknown>
) =>
  singleResult(
    await server.executeOperation({ query, variables }, { contextValue })
  )
const codeOf = ({ errors }: SingleResult) => {
  const extensions = errors?.[0]?.['extensions']
  return isRecord(extensions) ? extensions['code'] : undefined
}
const field = (result: SingleResult, name: string): Record<string, unknown> => {
  const value = isRecord(result.data) ? result.data[name] : undefined
  if (!isRecord(value)) throw new Error('missing ' + name)
  return value
}

describe('import resolvers (A.4)', () => {
  beforeEach(() => void work.splice(0))

  it('queues a job, then shows the draft once it is done', async () => {
    const ctx = await contextFor('ada@example.com')
    const started = await run(IMPORT, ctx, { url: URL_A })
    expect(started.errors).toBeUndefined()
    const job = field(started, 'importRecipe')
    expect(job).toMatchObject({
      url: URL_A,
      status: 'QUEUED',
      error: null,
      draft: null
    })

    const waiting = await run(JOB, ctx, { id: job['_id'] })
    expect(field(waiting, 'importJob')).toMatchObject({
      status: 'QUEUED',
      draft: null
    })

    for (const item of work.splice(0)) await item()
    const done = await run(JOB, ctx, { id: job['_id'] })
    expect(field(done, 'importJob')).toMatchObject({
      status: 'DONE',
      draft: {
        name: 'Red lentil dahl & rice',
        portions: 4,
        sourceUrl: URL_A,
        steps: [
          'Fry the onion & garlic.',
          'Add lentils and water.',
          'Simmer for 20 minutes.'
        ],
        ingredients: expect.arrayContaining([
          { name: 'red lentils', quantity: 200, measure: 'g' }
        ])
      }
    })
  })

  it('answers an invalid address with a clear error and queues nothing', async () => {
    const ctx = await contextFor('ada@example.com')
    const bad = await run(IMPORT, ctx, { url: 'dahl recipe' })
    expect(codeOf(bad)).toBe('BAD_USER_INPUT')
    expect(bad.errors?.[0]?.message).toBe(
      'That is not a web address. Start with https://'
    )
    expect(work).toHaveLength(0)
  })

  it('needs a signed-in user', async () => {
    const ctx = withoutUser(await contextFor('ada@example.com'))
    expect((await run(IMPORT, ctx, { url: URL_A })).errors?.[0]?.message).toBe(
      'Not logged in!'
    )
    expect((await run(JOB, ctx, { id: 'a' })).errors?.[0]?.message).toBe(
      'Not logged in!'
    )
  })

  it('shows a job only to the user who started it', async () => {
    const ada = await contextFor('ada@example.com')
    const bob = await contextFor('bob@example.com')
    const job = field(await run(IMPORT, ada, { url: URL_A }), 'importRecipe')
    expect(codeOf(await run(JOB, bob, { id: job['_id'] }))).toBe('NOT_FOUND')
  })
})
