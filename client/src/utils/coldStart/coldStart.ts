import { ApolloLink, Observable } from '@apollo/client'

/**
 * B.1: counts GraphQL requests in flight, so the app can show a waking-up message
 * when the free-tier server is cold starting (about 30-60 s after idle).
 */

/** A request still waiting after this long is treated as a cold start. */
export const COLD_START_DELAY_MS = 3000

let pending = 0
const listeners = new Set<() => void>()

const notify = (): void => listeners.forEach((listener) => listener())

/** Marks a request as started; returns a function that marks it finished (once). */
export const trackRequest = (): (() => void) => {
  pending += 1
  notify()
  let done = false
  return () => {
    if (done) return
    done = true
    pending -= 1
    notify()
  }
}

export const pendingCount = (): number => pending

export const subscribePending = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** For tests: forgets every pending request and listener. */
export const resetPending = (): void => {
  pending = 0
  listeners.clear()
}

/** An Apollo link that tracks each request until it completes, fails or is cancelled. */
export const coldStartLink = new ApolloLink(
  (operation, forward) =>
    new Observable((observer) => {
      const end = trackRequest()
      const subscription = forward(operation).subscribe({
        next: (value) => observer.next(value),
        error: (error: unknown) => {
          end()
          observer.error(error)
        },
        complete: () => {
          end()
          observer.complete()
        }
      })
      return () => {
        end()
        subscription.unsubscribe()
      }
    })
)
