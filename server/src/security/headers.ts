import type { NextFunction, Request, Response } from 'express'

/**
 * Defense-in-depth HTTP security headers for API responses.
 * Applied to every route (/health, /graphql, /analytics/events, /admin/brand-health).
 */
export const securityHeaders =
  () =>
  (req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=()'
    )
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains'
      )
    }
    next()
  }
