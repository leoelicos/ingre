/**
 * B.15: server feature flags, a simple store in the FEATURE_FLAGS environment setting
 * (comma-separated names, e.g. FEATURE_FLAGS=cookmode,export). Empty means all off.
 * Clients read the list with the featureFlags query.
 */

export const serverFeatureFlags = (
  env: NodeJS.ProcessEnv = process.env
): string[] => [
  ...new Set(
    (env['FEATURE_FLAGS'] ?? '')
      .split(',')
      .map((name) => name.trim())
      .filter((name) => name !== '')
  )
]

/** Whether a server feature flag is on. Off unless FEATURE_FLAGS lists it. */
export const featureFlagEnabled = (
  flag: string,
  env: NodeJS.ProcessEnv = process.env
): boolean => serverFeatureFlags(env).includes(flag)

export const featureFlags = (): string[] => serverFeatureFlags()
