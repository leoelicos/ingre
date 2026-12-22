import express, { json, urlencoded } from 'express'
import cors from 'cors'
import { ApolloServer } from '@apollo/server'
import { expressMiddleware } from '@as-integrations/express4'
import { resolvers } from './src/schemas/resolvers'
import { typeDefs } from './src/schemas/typeDefs'
import { buildContext } from './src/context'
import { MyContext } from './src/schemas/types'
import { requestLogger } from './src/logging/logger'

/**
 * The API: Express + Apollo on /graphql. Call it once the database is set
 * (src/postgres/db.ts): server.ts does with Postgres, e2e.ts with an in-memory PGlite.
 */
export const startApi = async (port: string | number): Promise<void> => {
  const app = express()
  // B.7: one JSON log line per request, with a requestId, when JSON_LOGS=on
  app.use(requestLogger())
  const server = new ApolloServer<MyContext>({ typeDefs, resolvers })
  await server.start()
  app.use(
    '/graphql',
    cors<cors.CorsRequest>({ origin: '*' }),
    json({ limit: '13MB' }),
    urlencoded({ limit: '13MB', extended: true }),
    expressMiddleware(server, {
      context: async ({ req }) => buildContext(req.headers)
    })
  )

  app.listen(port, () => {
    console.log(`API server running at http://localhost:${port}/graphql`)
  })
}
