import { readStored, writeStored } from '../storage/storage'

/**
 * Feature flags (#208): unfinished features stay off until someone opts in.
 * Everything is off by default. `?flags=<name>` turns a flag on for this device
 * and it stays on; `?flags=` (empty) turns every flag off again.
 */
/** The paid-tier `tiers` flag went with the paid plans (D.13). */
export const FLAGS = [
  'substitutions',
  'offlinesync',
  'analytics',
  'photoscan',
  'expiry',
  'micro',
  'optimistic',
  'events',
  'help',
  'seasonal',
  'scaler',
  'cards',
  'export',
  'cookwith',
  'cookmode',
  'nutrition',
  'voicecommands',
  'coldstart',
  'planner',
  'household',
  'recipeimport',
  'credits',
  'brandhealth'
] as const
export type Flag = (typeof FLAGS)[number]

export const FLAGS_KEY = 'ingre.flags'

/** B.15: flags the server lists (featureFlags query), kept on this device. */
export const SERVER_FLAGS_KEY = 'ingre.serverFlags'

const isFlag = (value: unknown): value is Flag =>
  (FLAGS as readonly unknown[]).includes(value)

/** The known flags in a stored list; null when it is not a list. */
export const parseFlags = (value: unknown): Flag[] | null =>
  Array.isArray(value) ? value.filter(isFlag) : null

/** The flags named in `?flags=a,b`; null when the query has none. */
export const flagsFromSearch = (search: string): Flag[] | null => {
  const named = new URLSearchParams(search).get('flags')
  return named === null ? null : named.split(',').filter(isFlag)
}

/** The known flags in the server's list; unknown names are ignored. */
export const parseServerFlags = (value: unknown): Flag[] =>
  parseFlags(value) ?? []

/** Keeps the flags the server listed, so later pages use them too. */
export const storeServerFlags = (
  value: unknown,
  storage: Storage = localStorage
): void => writeStored(SERVER_FLAGS_KEY, parseServerFlags(value), storage)

const withServerFlags = (flags: Flag[], storage: Storage): Flag[] => [
  ...new Set([
    ...flags,
    ...(readStored(SERVER_FLAGS_KEY, parseFlags, [], storage) ?? [])
  ])
]

/**
 * The flags this page runs with: the query if it names any, else what the device
 * kept, plus the flags the server lists (B.15).
 */
export const resolveFlags = (
  search: string,
  storage: Storage = localStorage
): Flag[] => {
  const fromSearch = flagsFromSearch(search)
  if (fromSearch === null)
    return withServerFlags(
      readStored(FLAGS_KEY, parseFlags, [], storage),
      storage
    )
  writeStored(FLAGS_KEY, fromSearch, storage)
  return withServerFlags(fromSearch, storage)
}

export const isEnabled = (flag: Flag, enabled: readonly Flag[]): boolean =>
  enabled.includes(flag)
