import express, { json, urlencoded } from 'express'
import cors from 'cors'
import { brandHealthHandler } from './src/brandHealth/route'
import { ApolloServer } from '@apollo/server'
import { expressMiddleware } from '@as-integrations/express4'
import { resolvers } from './src/schemas/resolvers'
import { typeDefs } from './src/schemas/typeDefs'
import { buildContext } from './src/context'
import { MyContext } from './src/schemas/types'
import { health } from './src/health'
import { analyticsEventsHandler } from './src/analytics/route'
import { limitValidationRules, rateLimit } from './src/limits/limits'
import { requestLogger } from './src/logging/logger'
import { securityHeaders } from './src/security/headers'

/**
 * The API: Express + Apollo on /graphql. Call it once the database is set
 * (src/postgres/db.ts): server.ts does with Postgres, e2e.ts with an in-memory PGlite.
 */
export const startApi = async (port: string | number): Promise<void> => {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)
  app.use(securityHeaders())
  // B.7: one JSON log line per request, with a requestId, when JSON_LOGS=on
  app.use(requestLogger())
  // B.8: 100 requests per minute per IP, 429 above that, when RATE_LIMIT=on
  app.use(rateLimit())
  // B.8: GraphQL depth limit 10 when RATE_LIMIT=on
  const server = new ApolloServer<MyContext>({
    typeDefs,
    resolvers,
    validationRules: limitValidationRules()
  })
  await server.start()
  // B.1: liveness check for the host and for uptime pings
  app.get('/health', health)
  // D.20: brand health dashboard for admins (answers 404 unless BRAND_HEALTH=on)
  const brandHealth = brandHealthHandler()
  app.options('/admin/brand-health', brandHealth.preflight)
  app.get('/admin/brand-health', brandHealth)
  // D.6: opt-in analytics events (stores nothing unless ANALYTICS_EVENTS=on)
  const analyticsEvents = analyticsEventsHandler()
  app.options('/analytics/events', analyticsEvents.preflight)
  app.post('/analytics/events', json({ limit: '4kb' }), analyticsEvents)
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
