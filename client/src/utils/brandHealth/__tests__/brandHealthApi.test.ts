/* D.20: the client asks GET /admin/brand-health with the signed-in person's Firebase ID token. */
import {
  brandHealthEndpoint,
  fetchBrandHealth,
  graphqlUrl,
  parseBrandHealth
} from '../brandHealthApi'

const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

const stubFetch = (status: number, body: unknown) => {
  const calls: { url: string; init: RequestInit | undefined }[] = []
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    calls.push({ url, init })
    return Promise.resolve({
      status,
      ok: status >= 200 && status < 300,
      json: () => Promise.resolve(body)
    } as Response)
  }) as typeof fetch
  return calls
}

const summary = {
  events: [
    { name: 'ticket_added', count: 2 },
    { name: 'mode_switched', count: 0 }
  ],
  total: 2
}

describe('graphqlUrl', () => {
  it('uses the override, else production or local', () => {
    expect(graphqlUrl('test', 'https://x/graphql')).toBe('https://x/graphql')
    expect(graphqlUrl('production', '')).toBe(
      'https://ingre-backend.onrender.com/graphql'
    )
    expect(graphqlUrl('test', '')).toBe('http://localhost:3001/graphql')
  })
})

describe('brandHealthEndpoint', () => {
  it('sits beside the GraphQL endpoint', () => {
    expect(brandHealthEndpoint('https://api.example/graphql')).toBe(
      'https://api.example/admin/brand-health'
    )
  })
})

describe('parseBrandHealth', () => {
  it('reads events and a total', () => {
    expect(parseBrandHealth(summary)).toEqual(summary)
  })

  it.each([
    ['not an object', null],
    ['no events', { total: 1 }],
    ['events not a list', { events: {}, total: 1 }],
    ['bad event', { events: [{ name: 1, count: 2 }], total: 2 }],
    ['bad count', { events: [{ name: 'a', count: '2' }], total: 2 }],
    ['bad total', { events: [], total: 'x' }]
  ])('rejects %s', (_label, body) => {
    expect(parseBrandHealth(body)).toBeNull()
  })
})

describe('fetchBrandHealth', () => {
  it('uses the default URL and token lookup (Firebase off in tests: no token)', async () => {
    const calls = stubFetch(200, summary)
    expect(await fetchBrandHealth()).toEqual({ status: 'unauthorized' })
    expect(calls).toHaveLength(0)
  })

  it('is unauthorized without a signed-in token, and sends nothing', async () => {
    const calls = stubFetch(200, summary)
    expect(
      await fetchBrandHealth('/admin/brand-health', async () => null)
    ).toEqual({ status: 'unauthorized' })
    expect(calls).toHaveLength(0)
  })

  it('sends the token and returns the summary', async () => {
    const calls = stubFetch(200, summary)
    expect(
      await fetchBrandHealth('/admin/brand-health', async () => 'tok')
    ).toEqual({ status: 'ok', summary })
    expect(calls[0]?.init?.headers).toEqual({ Authorization: 'Bearer tok' })
  })

  it.each([401, 403, 404])('is unauthorized on %i', async (status) => {
    stubFetch(status, { error: 'no' })
    expect(
      await fetchBrandHealth('/admin/brand-health', async () => 'tok')
    ).toEqual({ status: 'unauthorized' })
  })

  it('is an error on 503 or a body it cannot read', async () => {
    stubFetch(503, {})
    expect(
      await fetchBrandHealth('/admin/brand-health', async () => 'tok')
    ).toEqual({ status: 'error' })
    stubFetch(200, { nope: true })
    expect(
      await fetchBrandHealth('/admin/brand-health', async () => 'tok')
    ).toEqual({ status: 'error' })
  })

  it('is an error when the network or the token lookup fails', async () => {
    globalThis.fetch = (() =>
      Promise.reject(new Error('offline'))) as typeof fetch
    expect(
      await fetchBrandHealth('/admin/brand-health', async () => 'tok')
    ).toEqual({ status: 'error' })
    expect(
      await fetchBrandHealth('/admin/brand-health', () =>
        Promise.reject(new Error('no token'))
      )
    ).toEqual({ status: 'error' })
  })
})
