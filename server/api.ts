import express, { json, raw, urlencoded } from 'express'
import cors from 'cors'
import { brandHealthHandler } from './src/brandHealth/route'
import { ApolloServer } from '@apollo/server'
import { expressMiddleware } from '@as-integrations/express4'
import { resolvers } from './src/schemas/resolvers'
import { typeDefs } from './src/schemas/typeDefs'
import { buildContext } from './src/context'
import { MyContext } from './src/schemas/types'
import { UserApi } from './src/datasources/user'
import { StoreApi } from './src/datasources/store'
import { appleNotifications, googleRtdn } from './src/webhooks/store'
import { assertNoProductionKeys } from './src/payments/keyGuard'
import { EntitlementApi } from './src/datasources/entitlement'
import { revenueCatSync } from './src/payments/revenuecat'
import { paddleWebhook } from './src/webhooks/paddle'
import { revenueCatWebhook } from './src/webhooks/revenuecat'
import { health } from './src/health'
import { analyticsEventsHandler } from './src/analytics/route'
import { limitValidationRules, rateLimit } from './src/limits/limits'
import { requestLogger } from './src/logging/logger'

/**
 * The API: Express + Apollo on /graphql and the payment webhooks. Call it once the
 * database is set (src/postgres/db.ts): server.ts does with Postgres, e2e.ts with an
 * in-memory PGlite.
 */
export const startApi = async (port: string | number): Promise<void> => {
  // Paddle + RevenueCat: a test or sandbox run with a production payment key stops here
  assertNoProductionKeys(process.env)
  const app = express()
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
  // #314: App Store and Google Play subscription notices (verified with each store)
  // B.1: liveness check for the host and for uptime pings
  app.get('/health', health)
  const store = new StoreApi()
  app.post('/store/google/rtdn', json(), googleRtdn(store, new UserApi()))
  app.post(
    '/store/apple/notifications',
    json({ limit: '1MB' }),
    appleNotifications(store, new UserApi())
  )
  // Paddle + RevenueCat: web subscriptions (Paddle, signature-checked over the raw body)
  // and store purchases reported by RevenueCat, normalised into one entitlement
  const entitlements = new EntitlementApi()
  app.post(
    '/paddle/webhook',
    raw({ type: 'application/json' }),
    paddleWebhook(entitlements, revenueCatSync(process.env))
  )
  app.post(
    '/revenuecat/webhook',
    json({ limit: '1MB' }),
    revenueCatWebhook(entitlements)
  )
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
