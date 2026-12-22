import type { NextFunction, Request, Response } from 'express'
import { buildSchema, parse, validate } from 'graphql'
import {
  MAX_QUERY_DEPTH,
  MAX_REQUESTS_PER_MINUTE,
  createRateLimiter,
  depthLimitRule,
  limitValidationRules,
  limitsEnabled,
  rateLimit
} from './limits'

/* B.8: 100 requests per minute per IP (429 above that) and GraphQL depth limit 10. */

const fakeRes = () => {
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: undefined as unknown,
    setHeader(name: string, value: string) {
      this.headers[name] = value
    },
    status(code: number) {
      this.statusCode = code
      return this
    },
    json(body: unknown) {
      this.body = body
      return this
    }
  }
  return res
}

const call = (
  middleware: ReturnType<typeof rateLimit>,
  ip: string
): { res: ReturnType<typeof fakeRes>; next: jest.Mock } => {
  const res = fakeRes()
  const next = jest.fn()
  middleware(
    { ip } as unknown as Request,
    res as unknown as Response,
    next as unknown as NextFunction
  )
  return { res, next }
}

describe('limits settings (B.8)', () => {
  it('allows 100 requests per minute and a depth of 10', () => {
    expect(MAX_REQUESTS_PER_MINUTE).toBe(100)
    expect(MAX_QUERY_DEPTH).toBe(10)
  })

  it('is off unless RATE_LIMIT is on', () => {
    expect(limitsEnabled({})).toBe(false)
    expect(limitsEnabled({ RATE_LIMIT: 'off' })).toBe(false)
    expect(limitsEnabled({ RATE_LIMIT: 'on' })).toBe(true)
  })
})

describe('rateLimit (B.8)', () => {
  it('does nothing when disabled', () => {
    const middleware = rateLimit({ enabled: false, now: () => 0 })
    for (let i = 0; i < 150; i += 1)
      expect(call(middleware, '1.1.1.1').next).toHaveBeenCalled()
  })

  it('lets 100 requests per IP through in a minute and answers the next with 429', () => {
    const middleware = rateLimit({ enabled: true, now: () => 0 })
    for (let i = 0; i < 100; i += 1)
      expect(call(middleware, '1.1.1.1').next).toHaveBeenCalled()
    const { res, next } = call(middleware, '1.1.1.1')
    expect(next).not.toHaveBeenCalled()
    expect(res.statusCode).toBe(429)
    expect(res.body).toEqual({
      error: 'Too many requests. Try again in a minute.'
    })
    expect(res.headers['retry-after']).toBe('60')
  })

  it('counts each IP separately', () => {
    const middleware = rateLimit({ enabled: true, now: () => 0 })
    for (let i = 0; i < 100; i += 1) call(middleware, '1.1.1.1')
    expect(call(middleware, '1.1.1.1').res.statusCode).toBe(429)
    expect(call(middleware, '2.2.2.2').next).toHaveBeenCalled()
  })

  it('starts a new window after a minute', () => {
    let clock = 0
    const middleware = rateLimit({ enabled: true, now: () => clock })
    for (let i = 0; i < 101; i += 1) call(middleware, '1.1.1.1')
    expect(call(middleware, '1.1.1.1').res.statusCode).toBe(429)
    clock = 60_000
    expect(call(middleware, '1.1.1.1').next).toHaveBeenCalled()
  })

  it('forgets old windows so the map does not grow forever', () => {
    let clock = 0
    const limiter = createRateLimiter(() => clock)
    limiter.hit('a')
    clock = 120_000
    limiter.hit('b')
    expect(limiter.size()).toBe(1)
  })

  it('treats a request with no IP as one shared bucket', () => {
    const middleware = rateLimit({ enabled: true, now: () => 0 })
    const res = fakeRes()
    const next = jest.fn()
    middleware(
      {} as unknown as Request,
      res as unknown as Response,
      next as unknown as NextFunction
    )
    expect(next).toHaveBeenCalled()
  })

  it('uses the limits flag from the environment by default', () => {
    const before = process.env['RATE_LIMIT']
    delete process.env['RATE_LIMIT']
    try {
      expect(call(rateLimit(), '1.1.1.1').next).toHaveBeenCalled()
    } finally {
      if (before !== undefined) process.env['RATE_LIMIT'] = before
    }
  })
})

const schema = buildSchema(`
  type Query { a: A, plain: String }
  type A { b: B, name: String }
  type B { c: C }
  type C { d: D }
  type D { e: E }
  type E { f: F }
  type F { g: G }
  type G { h: H }
  type H { i: I }
  type I { j: J }
  type J { k: String }
  type Mutation { save: A }
`)

const errorsFor = (query: string, maxDepth = MAX_QUERY_DEPTH) =>
  validate(schema, parse(query), [depthLimitRule(maxDepth)])

describe('depthLimitRule (B.8)', () => {
  it('allows a query 10 levels deep', () => {
    expect(
      errorsFor('{ a { b { c { d { e { f { g { h { i { j } } } } } } } } } }')
    ).toEqual([])
  })

  it('refuses a query 11 levels deep', () => {
    const errors = errorsFor(
      '{ a { b { c { d { e { f { g { h { i { j { k } } } } } } } } } } a { name } }'
    )
    expect(errors.map((e) => e.message)).toEqual([
      'Query is too deep: 11 levels, the limit is 10.'
    ])
  })

  it('counts depth through fragments and inline fragments', () => {
    const deep = `{
      ...Top
    }
    fragment Top on Query {
      a { ... on A { b { c { d { e { f { g { h { i { j { k } } } } } } } } } } }
    }`
    expect(errorsFor(deep).map((e) => e.message)).toEqual([
      'Query is too deep: 11 levels, the limit is 10.'
    ])
  })

  it('does not loop on a fragment that spreads itself', () => {
    const loop = `{
      ...Loop
    }
    fragment Loop on Query {
      plain
      ...Loop
    }`
    expect(errorsFor(loop).map((e) => e.message)).not.toContain(
      'Query is too deep: 2 levels, the limit is 10.'
    )
  })

  it('ignores a spread of a fragment that does not exist', () => {
    expect(errorsFor('{ ...Missing }')).toEqual([])
  })

  it('checks mutations too', () => {
    expect(
      errorsFor(
        'mutation { save { b { c { d { e { f { g { h { i { j { k } } } } } } } } } } }',
        5
      ).map((e) => e.message)
    ).toEqual(['Query is too deep: 11 levels, the limit is 5.'])
  })
})

describe('limitValidationRules (B.8)', () => {
  it('adds the depth limit only when enabled', () => {
    expect(limitValidationRules(false)).toEqual([])
    expect(limitValidationRules(true)).toHaveLength(1)
  })

  it('follows RATE_LIMIT by default', () => {
    const before = process.env['RATE_LIMIT']
    delete process.env['RATE_LIMIT']
    try {
      expect(limitValidationRules()).toEqual([])
      process.env['RATE_LIMIT'] = 'on'
      expect(limitValidationRules()).toHaveLength(1)
    } finally {
      if (before === undefined) delete process.env['RATE_LIMIT']
      else process.env['RATE_LIMIT'] = before
    }
  })
})

describe('createRateLimiter memory cap', () => {
  it('caps tracked IPs to prevent unbounded memory growth', () => {
    const limiter = createRateLimiter(() => 1000, 3)
    expect(limiter.hit('1.1.1.1')).toBe(true)
    expect(limiter.hit('2.2.2.2')).toBe(true)
    expect(limiter.hit('3.3.3.3')).toBe(true)
    expect(limiter.hit('4.4.4.4')).toBe(true)
    expect(limiter.size()).toBe(3)
  })
})
