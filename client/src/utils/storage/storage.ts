import { publishListChange } from '../events/listEvents'
/** Typed localStorage access. Bad, missing or unreadable values yield the fallback. */
export type Parse<T> = (value: unknown) => T | null

export const readStored = <T>(
  key: string,
  parse: Parse<T>,
  fallback: T,
  storage: Storage = localStorage
): T => {
  const raw = storage.getItem(key)
  if (raw === null) return fallback
  try {
    return parse(JSON.parse(raw)) ?? fallback
  } catch {
    return fallback
  }
}

export const writeStored = <T>(
  key: string,
  value: T,
  storage: Storage = localStorage
): void => {
  storage.setItem(key, JSON.stringify(value))
  publishListChange(key)
}

/*
 * Same-tab changes (A.15): a voice command writes the extras from outside the list, so
 * every mounted reader of that key re-reads it. Other tabs already hear the browser's
 * "storage" event.
 */
const listeners = new Map<string, Set<() => void>>()

export const notifyStored = (key: string): void =>
  listeners.get(key)?.forEach((listener) => listener())

/** Calls `listener` when this tab writes `key`; returns the unsubscribe. */
export const subscribeStored = (
  key: string,
  listener: () => void
): (() => void) => {
  const set = listeners.get(key) ?? new Set<() => void>()
  set.add(listener)
  listeners.set(key, set)
  return () => {
    set.delete(listener)
  }
}
