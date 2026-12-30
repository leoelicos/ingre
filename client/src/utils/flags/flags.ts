import {
  notifyStored,
  readStored,
  subscribeStored,
  writeStored
} from '../storage/storage'

/**
 * Feature flags (#208): unfinished features stay off until someone opts in.
 * Everything is off by default. A person turns a flag on or off in Settings, under
 * Features; the choice is a Settings user attribute kept on this device in
 * `localStorage` (`ingre.flags` for flags turned on, `ingre.flags.off` for flags
 * turned off). The `?flags=` query parameter is no longer read.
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

/** Flags this person turned on in Settings. */
export const FLAGS_KEY = 'ingre.flags'

/** Flags this person turned off in Settings, even if the server lists them. */
export const FLAGS_OFF_KEY = 'ingre.flags.off'

/** B.15: flags the server lists (featureFlags query), kept on this device. */
export const SERVER_FLAGS_KEY = 'ingre.serverFlags'

const isFlag = (value: unknown): value is Flag =>
  (FLAGS as readonly unknown[]).includes(value)

/** The known flags in a stored list; null when it is not a list. */
export const parseFlags = (value: unknown): Flag[] | null =>
  Array.isArray(value) ? value.filter(isFlag) : null

/** The known flags in the server's list; unknown names are ignored. */
export const parseServerFlags = (value: unknown): Flag[] =>
  parseFlags(value) ?? []

/** Keeps the flags the server listed, so later pages use them too. */
export const storeServerFlags = (
  value: unknown,
  storage: Storage = localStorage
): void => {
  writeStored(SERVER_FLAGS_KEY, parseServerFlags(value), storage)
  notifyStored(SERVER_FLAGS_KEY)
}

/** The flags the server lists, as kept on this device. */
export const serverFlags = (storage: Storage = localStorage): Flag[] =>
  readStored(SERVER_FLAGS_KEY, parseFlags, [], storage)

/** The flags this person turned on in Settings. */
export const deviceFlags = (storage: Storage = localStorage): Flag[] =>
  readStored(FLAGS_KEY, parseFlags, [], storage)

/** The flags this person turned off in Settings. */
export const turnedOffFlags = (storage: Storage = localStorage): Flag[] =>
  readStored(FLAGS_OFF_KEY, parseFlags, [], storage)

/**
 * The flags this page runs with: the flags turned on in Settings plus the flags the
 * server lists (B.15), minus the flags turned off in Settings.
 */
export const resolveFlags = (storage: Storage = localStorage): Flag[] => {
  const off = turnedOffFlags(storage)
  return [
    ...new Set([...deviceFlags(storage), ...serverFlags(storage)])
  ].filter((flag) => !off.includes(flag))
}

export const isEnabled = (flag: Flag, enabled: readonly Flag[]): boolean =>
  enabled.includes(flag)

const without = (flags: readonly Flag[], flag: Flag): Flag[] =>
  flags.filter((one) => one !== flag)

/** Turns one flag on or off in Settings, for this device, and tells every reader. */
export const setFlag = (
  flag: Flag,
  on: boolean,
  storage: Storage = localStorage
): void => {
  const kept = deviceFlags(storage)
  const off = turnedOffFlags(storage)
  writeStored(
    FLAGS_KEY,
    on ? [...new Set([...kept, flag])] : without(kept, flag),
    storage
  )
  writeStored(
    FLAGS_OFF_KEY,
    on ? without(off, flag) : [...new Set([...off, flag])],
    storage
  )
  notifyStored(FLAGS_KEY)
  notifyStored(FLAGS_OFF_KEY)
}

/** Forgets every Settings choice, so only the flags the server lists stay on. */
export const resetFlags = (storage: Storage = localStorage): void => {
  writeStored(FLAGS_KEY, [], storage)
  writeStored(FLAGS_OFF_KEY, [], storage)
  notifyStored(FLAGS_KEY)
  notifyStored(FLAGS_OFF_KEY)
}

const FLAG_KEYS: readonly string[] = [
  FLAGS_KEY,
  FLAGS_OFF_KEY,
  SERVER_FLAGS_KEY
]

/** Calls `listener` when a flag changes in this tab or another tab. */
export const subscribeFlags = (listener: () => void): (() => void) => {
  const stops = FLAG_KEYS.map((key) => subscribeStored(key, listener))
  const onStorage = (event: StorageEvent): void => {
    if (event.key === null || FLAG_KEYS.includes(event.key)) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    stops.forEach((stop) => stop())
    window.removeEventListener('storage', onStorage)
  }
}
