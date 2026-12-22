import { gql, useQuery } from '@apollo/client'
import { useEffect } from 'react'
import { storeServerFlags } from './flags'

export const FEATURE_FLAGS_QUERY = gql(['query FeatureFlags { featureFlags }'])

/**
 * B.15: asks the server which flags are on and keeps them on this device.
 * Flags are read once per mount (useFlag), so a newly listed flag shows from the
 * next page load. If the server cannot be reached, or does not know the query
 * yet, the device flags are used unchanged.
 */
export const useServerFlags = (): void => {
  const { data } = useQuery<{ featureFlags: string[] }>(FEATURE_FLAGS_QUERY, {
    errorPolicy: 'ignore',
    fetchPolicy: 'network-only'
  })
  useEffect(() => {
    if (data?.featureFlags) storeServerFlags(data.featureFlags)
  }, [data])
}
