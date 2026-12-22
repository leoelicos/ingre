/*
 * D.6: opt-in sending of events to the server. Sent only when the 'analytics' flag is on
 * AND the person opted in. Free text is never sent.
 */
import { track, readEvents } from '../events'
import {
  CONSENT_KEY,
  hasAnalyticsConsent,
  setAnalyticsConsent
} from '../consent'
import {
  analyticsEndpoint,
  graphqlUrl,
  sendRemote,
  toRemotePayload
} from '../remote'
import { FLAGS_KEY } from '../../flags/flags'

const sent: { url: string; body: unknown }[] = []
const realFetch = globalThis.fetch

beforeEach(() => {
  localStorage.clear()
  sent.length = 0
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    sent.push({ url: String(url), body: JSON.parse(String(init?.body)) })
    return Promise.resolve(new Response(null, { status: 204 }))
  }) as typeof fetch
})

afterAll(() => {
  globalThis.fetch = realFetch
})

const optIn = () => {
  localStorage.setItem(FLAGS_KEY, JSON.stringify(['analytics']))
  setAnalyticsConsent(true)
}

describe('consent', () => {
  it('is off by default', () => {
    expect(hasAnalyticsConsent()).toBe(false)
  })

  it('is kept when opted in and cleared when opted out', () => {
    setAnalyticsConsent(true)
    expect(localStorage.getItem(CONSENT_KEY)).toBe('true')
    expect(hasAnalyticsConsent()).toBe(true)
    setAnalyticsConsent(false)
    expect(hasAnalyticsConsent()).toBe(false)
  })

  it('treats anything but true as no consent', () => {
    localStorage.setItem(CONSENT_KEY, '"yes"')
    expect(hasAnalyticsConsent()).toBe(false)
  })
})

describe('toRemotePayload', () => {
  it('drops free text and marks consent', () => {
    expect(
      toRemotePayload({
        name: 'ingredient_searched',
        at: '2026-12-21T10:00:00.000Z',
        props: { query: 'eggs', ingredients: 1, recipes: 2 }
      })
    ).toEqual({
      name: 'ingredient_searched',
      at: '2026-12-21T10:00:00.000Z',
      props: { ingredients: 1, recipes: 2 },
      consent: true
    })
    expect(
      toRemotePayload({
        name: 'war_room_item_added',
        at: 'x',
        props: { item: 'milk' }
      }).props
    ).toEqual({})
  })
})

describe('analyticsEndpoint', () => {
  it('sits beside the GraphQL endpoint', () => {
    expect(analyticsEndpoint('http://localhost:3001/graphql')).toBe(
      'http://localhost:3001/analytics/events'
    )
  })
})

describe('track with remote sending', () => {
  it('sends nothing without the flag, even with consent', async () => {
    setAnalyticsConsent(true)
    track('ticket_added', { recipeId: 'r1' })
    await Promise.resolve()
    expect(sent).toEqual([])
    expect(readEvents()).toHaveLength(1)
  })

  it('sends nothing with the flag but no consent', async () => {
    localStorage.setItem(FLAGS_KEY, JSON.stringify(['analytics']))
    track('ticket_added', { recipeId: 'r1' })
    await Promise.resolve()
    expect(sent).toEqual([])
  })

  it('sends the event when the flag is on and the person opted in', async () => {
    optIn()
    track('ingredient_searched', { query: 'eggs', ingredients: 1, recipes: 2 })
    await Promise.resolve()
    expect(sent).toHaveLength(1)
    expect(sent[0]?.url).toMatch(/\/analytics\/events$/)
    expect(sent[0]?.body).toMatchObject({
      name: 'ingredient_searched',
      props: { ingredients: 1, recipes: 2 },
      consent: true
    })
    expect(JSON.stringify(sent[0]?.body)).not.toContain('eggs')
  })

  it('never throws when sending fails', async () => {
    optIn()
    globalThis.fetch = (() =>
      Promise.reject(new Error('offline'))) as typeof fetch
    expect(() => track('ticket_added', { recipeId: 'r1' })).not.toThrow()
    await sendRemote({ name: 'ticket_added', at: 'x', props: {} })
    globalThis.fetch = (() => {
      throw new Error('no fetch')
    }) as typeof fetch
    expect(() => track('ticket_added', { recipeId: 'r1' })).not.toThrow()
    expect(readEvents()).toHaveLength(2)
  })
})

describe('graphqlUrl', () => {
  it('uses the override, else production or local', () => {
    expect(graphqlUrl('production', 'https://x.test/graphql')).toBe(
      'https://x.test/graphql'
    )
    expect(graphqlUrl('production', '')).toBe(
      'https://ingre-backend.onrender.com/graphql'
    )
    expect(graphqlUrl('test', '')).toBe('http://localhost:3001/graphql')
  })
})
