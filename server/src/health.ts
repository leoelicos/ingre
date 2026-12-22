import type { Request, Response } from 'express'

/**
 * B.1: GET /health answers 200 once the API is listening. The server only listens
 * after the database is ready (server.ts), so a 200 means it can serve requests.
 */
export const health = (_req: Request, res: Response): void => {
  res.status(200).json({ status: 'ok' })
}
