/*
 * One microphone permission for every voice feature. A refusal is remembered in memory for
 * this page only, so nothing asks again in a loop; the browser's permission change clears it.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react'

interface MicPermission {
  readonly denied: boolean
  /** show the calm inline note */
  readonly note: boolean
  readonly dismissed: boolean
}

const initial: MicPermission = { denied: false, note: false, dismissed: false }
let current = initial
let watching = false
let generation = 0
let status: PermissionStatus | null = null
const readers = new Set<() => void>()
const changes = new Set<(denied: boolean) => void>()

const set = (next: MicPermission): void => {
  current = next
  readers.forEach((reader) => reader())
}

export const micDenied = (): boolean => current.denied
export const denyMic = (): void =>
  set({ denied: true, note: true, dismissed: false })
export const dismissMicNote = (): void =>
  set({ ...current, note: false, dismissed: true })

const changed = (): void => {
  const denied = (status as PermissionStatus).state === 'denied'
  set({ denied, note: denied, dismissed: false })
  changes.forEach((change) => change(denied))
}

const watch = (): void => {
  if (watching) return
  watching = true
  const permissions: Permissions | undefined = navigator.permissions
  if (permissions === undefined) return
  const mine = generation
  void Promise.resolve()
    .then(() => permissions.query({ name: 'microphone' as PermissionName }))
    .then(
      (result) => {
        if (mine !== generation) return
        status = result
        result.addEventListener('change', changed)
        /* already blocked before the page opened: say so only when the mic is asked for */
        if (result.state === 'denied') set({ ...current, denied: true })
      },
      () => {
        /* browsers that cannot query the microphone still report refusals when listening */
      }
    )
}

const subscribe = (reader: () => void): (() => void) => {
  readers.add(reader)
  watch()
  return () => {
    readers.delete(reader)
  }
}
const snapshot = (): MicPermission => current

export const useMicPermission = (): MicPermission =>
  useSyncExternalStore(subscribe, snapshot)

/** Runs when the person changes the microphone permission in the browser. */
export const useMicPermissionChange = (
  onChange: (denied: boolean) => void
): void => {
  const latest = useRef(onChange)
  useEffect(() => {
    latest.current = onChange
  })
  useEffect(() => {
    const listener = (denied: boolean): void => latest.current(denied)
    changes.add(listener)
    return () => {
      changes.delete(listener)
    }
  }, [])
}

export const resetMicPermission = (): void => {
  generation += 1
  status?.removeEventListener('change', changed)
  status = null
  watching = false
  current = initial
}
