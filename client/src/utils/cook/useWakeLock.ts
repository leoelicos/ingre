/*
 * Cook mode (A.2): keep the screen on while cooking, with the Screen Wake Lock API where the
 * browser has it. The browser lets go whenever the page is hidden, so it is asked again when
 * the page comes back.
 */
import { useEffect, useState } from 'react'

export interface WakeLockSentinelLike {
  readonly released: boolean
  readonly release: () => Promise<void>
}

export interface WakeLockHost {
  readonly request: (type: 'screen') => Promise<WakeLockSentinelLike>
}

export type WakeLockStatus = 'pending' | 'on' | 'unsupported' | 'denied'

const isWakeLock = (value: unknown): value is WakeLockHost =>
  typeof Reflect.get(Object(value), 'request') === 'function'

/** The browser's wake lock; null when it has none. */
export const browserWakeLock = (
  host: object = navigator
): WakeLockHost | null => {
  const found = Reflect.get(host, 'wakeLock')
  return isWakeLock(found) ? found : null
}

export const useWakeLock = (lock: WakeLockHost | null): WakeLockStatus => {
  const [status, setStatus] = useState<WakeLockStatus>(
    lock === null ? 'unsupported' : 'pending'
  )
  useEffect(() => {
    if (lock === null) return
    let held: WakeLockSentinelLike | null = null
    let gone = false
    const acquire = async (): Promise<void> => {
      try {
        const sentinel = await lock.request('screen')
        if (gone) {
          await sentinel.release()
          return
        }
        held = sentinel
        setStatus('on')
      } catch {
        setStatus('denied')
      }
    }
    const comeBack = (): void => {
      if (
        document.visibilityState === 'visible' &&
        (held === null || held.released)
      )
        void acquire()
    }
    void acquire()
    document.addEventListener('visibilitychange', comeBack)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', comeBack)
      held?.release().catch(() => undefined)
    }
  }, [lock])
  return status
}
