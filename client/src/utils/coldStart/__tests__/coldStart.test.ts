import { ApolloLink, Observable, gql } from '@apollo/client'
import {
  COLD_START_DELAY_MS,
  coldStartLink,
  pendingCount,
  resetPending,
  subscribePending,
  trackRequest
} from '../coldStart'

const QUERY = gql`
  query Ping {
    ping
  }
`

const run = (link: ApolloLink) =>
  new Promise<void>((resolve, reject) => {
    ApolloLink.execute(link, { query: QUERY }).subscribe({
      complete: resolve,
      error: reject
    })
  })

describe('cold start request tracking (B.1)', () => {
  beforeEach(() => resetPending())

  it('counts a request while it runs and tells listeners', () => {
    const seen: number[] = []
    const stop = subscribePending(() => seen.push(pendingCount()))
    const end = trackRequest()
    expect(pendingCount()).toBe(1)
    const endAgain = trackRequest()
    end()
    end()
    expect(pendingCount()).toBe(1)
    endAgain()
    expect(pendingCount()).toBe(0)
    stop()
    trackRequest()()
    expect(seen).toEqual([1, 2, 1, 0])
  })

  it('waits 3 seconds before calling a request slow', () => {
    expect(COLD_START_DELAY_MS).toBe(3000)
  })

  it('counts a request through the Apollo link until it completes', async () => {
    let during = -1
    const slow = new ApolloLink(
      () =>
        new Observable((observer) => {
          during = pendingCount()
          observer.next({ data: { ping: true } })
          observer.complete()
        })
    )
    await run(coldStartLink.concat(slow))
    expect(during).toBe(1)
    expect(pendingCount()).toBe(0)
  })

  it('stops counting when the request fails', async () => {
    const failing = new ApolloLink(
      () =>
        new Observable((observer) => {
          observer.error(new Error('down'))
        })
    )
    await expect(run(coldStartLink.concat(failing))).rejects.toThrow('down')
    expect(pendingCount()).toBe(0)
  })

  it('stops counting when the caller unsubscribes early', () => {
    const hanging = new ApolloLink(() => new Observable(() => undefined))
    const sub = ApolloLink.execute(coldStartLink.concat(hanging), {
      query: QUERY
    }).subscribe({})
    expect(pendingCount()).toBe(1)
    sub.unsubscribe()
    expect(pendingCount()).toBe(0)
  })
})
