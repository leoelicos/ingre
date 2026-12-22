import type { NextFunction, Request, Response } from 'express'
import {
  createLogger,
  jsonLogsEnabled,
  newRequestId,
  requestLogger
} from './logger'

/* B.7: structured JSON logs with a requestId, written to stdout. */

describe('logger (B.7)', () => {
  it('is off unless JSON_LOGS is on', () => {
    expect(jsonLogsEnabled({})).toBe(false)
    expect(jsonLogsEnabled({ JSON_LOGS: 'off' })).toBe(false)
    expect(jsonLogsEnabled({ JSON_LOGS: 'on' })).toBe(true)
  })

  it('makes a different requestId each time', () => {
    const a = newRequestId()
    expect(a).toMatch(/^[0-9a-f-]{36}$/)
    expect(newRequestId()).not.toBe(a)
  })

  it('writes one JSON line with level, message, requestId, time and fields', () => {
    const lines: string[] = []
    const log = createLogger(
      (line) => lines.push(line),
      () => new Date('2026-12-14T00:00:00Z')
    )
    log.info('request', { requestId: 'r1', status: 200 })
    expect(lines).toHaveLength(1)
    expect(lines[0]?.endsWith('\n')).toBe(true)
    expect(JSON.parse(lines[0] ?? '')).toEqual({
      time: '2026-12-14T00:00:00.000Z',
      level: 'info',
      message: 'request',
      requestId: 'r1',
      status: 200
    })
  })

  it('includes the stack of an error', () => {
    const lines: string[] = []
    const log = createLogger((line) => lines.push(line))
    const error = new Error('boom')
    log.error('failed', { requestId: 'r2' }, error)
    const entry = JSON.parse(lines[0] ?? '')
    expect(entry.level).toBe('error')
    expect(entry.error.message).toBe('boom')
    expect(entry.error.stack).toContain('boom')
  })

  it('records a thrown value that is not an Error', () => {
    const lines: string[] = []
    const log = createLogger((line) => lines.push(line))
    log.error('failed', {}, 'plain')
    log.error('no fields given')
    expect(JSON.parse(lines[1] ?? '')).toEqual({
      time: expect.any(String),
      level: 'error',
      message: 'no fields given'
    })
    expect(JSON.parse(lines[0] ?? '').error).toEqual({ message: 'plain' })
  })
})

const fakeRes = () => {
  const listeners: Record<string, () => void> = {}
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    setHeader(name: string, value: string) {
      this.headers[name] = value
    },
    on(event: string, listener: () => void) {
      listeners[event] = listener
      return this
    },
    finish() {
      listeners['finish']?.()
    }
  }
  return res
}

describe('requestLogger (B.7)', () => {
  it('does nothing when JSON logs are off', () => {
    const lines: string[] = []
    const res = fakeRes()
    const next = jest.fn()
    requestLogger({ enabled: false, write: (l) => lines.push(l) })(
      { method: 'POST', path: '/graphql', headers: {} } as unknown as Request,
      res as unknown as Response,
      next as NextFunction
    )
    res.finish()
    expect(next).toHaveBeenCalled()
    expect(lines).toEqual([])
    expect(res.headers).toEqual({})
  })

  it('gives each request an id, returns it, and logs method, path, status and duration', () => {
    const lines: string[] = []
    const res = fakeRes()
    const next = jest.fn()
    let clock = 100
    requestLogger({
      enabled: true,
      write: (l) => lines.push(l),
      now: () => clock
    })(
      { method: 'POST', path: '/graphql', headers: {} } as unknown as Request,
      res as unknown as Response,
      next as NextFunction
    )
    clock = 142
    res.statusCode = 200
    res.finish()
    const id = res.headers['x-request-id']
    expect(id).toMatch(/^[0-9a-f-]{36}$/)
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({
      level: 'info',
      message: 'request',
      requestId: id,
      method: 'POST',
      path: '/graphql',
      status: 200,
      durationMs: 42
    })
    expect(next).toHaveBeenCalled()
  })

  it('keeps a well-formed incoming x-request-id and replaces a bad one', () => {
    for (const [incoming, kept] of [
      ['abc-123', true],
      ['bad id with spaces and <script>', false],
      ['x'.repeat(200), false]
    ] as const) {
      const res = fakeRes()
      requestLogger({ enabled: true, write: () => undefined })(
        {
          method: 'GET',
          path: '/health',
          headers: { 'x-request-id': incoming }
        } as unknown as Request,
        res as unknown as Response,
        jest.fn() as NextFunction
      )
      if (kept) expect(res.headers['x-request-id']).toBe(incoming)
      else expect(res.headers['x-request-id']).not.toBe(incoming)
    }
  })

  it('logs a 5xx response at error level', () => {
    const lines: string[] = []
    const res = fakeRes()
    requestLogger({ enabled: true, write: (l) => lines.push(l) })(
      { method: 'GET', path: '/x', headers: {} } as unknown as Request,
      res as unknown as Response,
      jest.fn() as NextFunction
    )
    res.statusCode = 503
    res.finish()
    expect(JSON.parse(lines[0] ?? '').level).toBe('error')
  })
})

describe('default output (B.7)', () => {
  it('writes info and errors to stdout by default', () => {
    const out = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true)
    try {
      const log = createLogger()
      log.info('hello')
      log.error('bad', {}, new Error('x'))
      expect(out).toHaveBeenCalledTimes(2)
      expect(JSON.parse(String(out.mock.calls[0]?.[0]))).toMatchObject({
        level: 'info',
        message: 'hello'
      })
    } finally {
      out.mockRestore()
    }
  })

  it('logs requests to stdout by default when JSON_LOGS=on', () => {
    const out = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true)
    const before = process.env['JSON_LOGS']
    process.env['JSON_LOGS'] = 'on'
    try {
      const res = fakeRes()
      requestLogger()(
        { method: 'GET', path: '/', headers: {} } as unknown as Request,
        res as unknown as Response,
        jest.fn() as NextFunction
      )
      res.finish()
      expect(out).toHaveBeenCalledTimes(1)
    } finally {
      if (before === undefined) delete process.env['JSON_LOGS']
      else process.env['JSON_LOGS'] = before
      out.mockRestore()
    }
  })
})
