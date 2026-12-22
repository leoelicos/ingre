import { randomUUID } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'

/**
 * B.7: structured JSON logs, one JSON object per line, written to stdout,
 * so the hosting platform's logs are enough. Off unless JSON_LOGS=on.
 */

type Level = 'info' | 'error'
type Fields = Record<string, unknown>

export interface Logger {
  info(message: string, fields?: Fields): void
  error(message: string, fields?: Fields, error?: unknown): void
}

export const jsonLogsEnabled = (
  env: Record<string, string | undefined> = process.env
): boolean => env['JSON_LOGS'] === 'on'

export const newRequestId = (): string => randomUUID()

const errorFields = (error: unknown): Fields =>
  error instanceof Error
    ? { message: error.message, stack: error.stack }
    : { message: String(error) }

export const createLogger = (
  write: (line: string) => void = (line) => process.stdout.write(line),
  now: () => Date = () => new Date()
): Logger => ({
  info(message, fields = {}) {
    write(
      `${JSON.stringify({ time: now().toISOString(), level: 'info' satisfies Level, message, ...fields })}\n`
    )
  },
  error(message, fields = {}, error) {
    write(
      `${JSON.stringify({
        time: now().toISOString(),
        level: 'error' satisfies Level,
        message,
        ...fields,
        ...(error === undefined ? {} : { error: errorFields(error) })
      })}\n`
    )
  }
})

/** An incoming id is kept only if it is short and plain, so it cannot inject log content. */
const SAFE_ID = /^[A-Za-z0-9._-]{1,64}$/

interface RequestLoggerOptions {
  readonly enabled?: boolean
  readonly write?: (line: string) => void
  readonly now?: () => number
}

/** Gives each request an id (X-Request-Id) and logs it once the response is sent. */
export const requestLogger = ({
  enabled = jsonLogsEnabled(),
  write,
  now = Date.now
}: RequestLoggerOptions = {}) => {
  const log = createLogger(write)
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!enabled) {
      next()
      return
    }
    const incoming = req.headers['x-request-id']
    const requestId =
      typeof incoming === 'string' && SAFE_ID.test(incoming)
        ? incoming
        : newRequestId()
    res.setHeader('x-request-id', requestId)
    const started = now()
    res.on('finish', () => {
      const fields = {
        requestId,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: now() - started
      }
      if (res.statusCode >= 500) log.error('request', fields)
      else log.info('request', fields)
    })
    next()
  }
}
