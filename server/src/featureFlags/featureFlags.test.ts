import { ApolloServer } from '@apollo/server'
import { typeDefs } from '../schemas/typeDefs'
import { resolvers } from '../schemas/resolvers'
import {
  featureFlagEnabled,
  serverFeatureFlags
} from '../featureFlags/featureFlags'
import type { MyContext } from '../schemas/types'

/* B.15: server feature flags from the FEATURE_FLAGS env setting (a simple store). */

describe('B.15 server feature flags', () => {
  it('reads a comma-separated list from FEATURE_FLAGS', () => {
    expect(serverFeatureFlags({})).toEqual([])
    expect(serverFeatureFlags({ FEATURE_FLAGS: '' })).toEqual([])
    expect(
      serverFeatureFlags({ FEATURE_FLAGS: ' tiers, cookmode ,,tiers' })
    ).toEqual(['tiers', 'cookmode'])
  })

  it('a flag is off unless it is listed', () => {
    expect(featureFlagEnabled('cookmode', {})).toBe(false)
    expect(featureFlagEnabled('cookmode', { FEATURE_FLAGS: 'tiers' })).toBe(
      false
    )
    expect(
      featureFlagEnabled('cookmode', { FEATURE_FLAGS: 'tiers,cookmode' })
    ).toBe(true)
  })

  it('lets clients read the server flags with featureFlags', async () => {
    const saved = process.env['FEATURE_FLAGS']
    process.env['FEATURE_FLAGS'] = 'cookmode,export'
    try {
      const server = new ApolloServer<MyContext>({
        typeDefs,
        resolvers: resolvers as never
      })
      const result = await server.executeOperation(
        { query: '{ featureFlags }' },
        { contextValue: { dataSources: {} } as MyContext }
      )
      if (result.body.kind !== 'single') throw new Error('incremental')
      expect(result.body.singleResult.errors).toBeUndefined()
      expect(result.body.singleResult.data?.['featureFlags']).toEqual([
        'cookmode',
        'export'
      ])
    } finally {
      if (saved === undefined) delete process.env['FEATURE_FLAGS']
      else process.env['FEATURE_FLAGS'] = saved
    }
  })
  it('reads process.env by default', () => {
    expect(typeof featureFlagEnabled('cookmode')).toBe('boolean')
    expect(Array.isArray(serverFeatureFlags())).toBe(true)
  })
})
