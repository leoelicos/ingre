import type { Request, Response } from 'express'
import { securityHeaders } from './headers'

const runMiddleware = (req: Partial<Request> = {}) => {
  const headers: Record<string, string> = {}
  const res = {
    setHeader(name: string, value: string) {
      headers[name] = value
    }
  } as unknown as Response
  const next = jest.fn()
  securityHeaders()(
    { secure: false, headers: {}, ...req } as Request,
    res,
    next
  )
  return { headers, next }
}

describe('securityHeaders', () => {
  it('sets baseline OWASP security headers on HTTP requests', () => {
    const { headers, next } = runMiddleware()
    expect(headers).toEqual({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
    })
    expect(next).toHaveBeenCalledTimes(1)
  })

  it('adds HSTS when request is secure', () => {
    const { headers } = runMiddleware({ secure: true })
    expect(headers['Strict-Transport-Security']).toBe(
      'max-age=31536000; includeSubDomains'
    )
  })

  it('adds HSTS when behind an HTTPS reverse proxy', () => {
    const { headers } = runMiddleware({
      headers: { 'x-forwarded-proto': 'https' }
    })
    expect(headers['Strict-Transport-Security']).toBe(
      'max-age=31536000; includeSubDomains'
    )
  })
})
