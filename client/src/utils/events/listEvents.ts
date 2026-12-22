import { isEnabled, resolveFlags } from '../flags/flags'

/**
 * B.18: simple in-process events for shopping list changes.
 *
 * When the 'events' flag is on, every write to a list key (ingre.list.* or
 * ingre.chips.*) tells the listeners. Listeners run in the same tab, one after
 * another; a listener that throws is skipped so the write and the other
 * listeners are not affected. Nothing listens yet: this is the hook for derived
 * updates later.
 */

export interface ListChange {
  key: string
}

export type ListListener = (change: ListChange) => void

const listeners = new Set<ListListener>()

export const isListKey = (key: string): boolean =>
  key.startsWith('ingre.list.') || key.startsWith('ingre.chips.')

export const onListChange = (listener: ListListener): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const clearListListeners = (): void => listeners.clear()

const eventsOn = (): boolean => {
  try {
    return isEnabled('events', resolveFlags(window.location.search))
  } catch {
    return false
  }
}

/** Called after a value is stored. Only list keys, and only with the flag on, publish. */
export const publishListChange = (key: string): void => {
  if (!isListKey(key) || !eventsOn()) return
  for (const listener of [...listeners]) {
    try {
      listener({ key })
    } catch {
      // a failing listener must not break the write or the other listeners
    }
  }
}
