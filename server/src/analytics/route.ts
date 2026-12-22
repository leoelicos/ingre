import type { Request, Response } from 'express'
import { db } from '../postgres/db'
import {
  analyticsEventsEnabled,
  insertEvent,
  parseIncomingEvent
} from './events'

type Env = Readonly<Record<string, string | undefined>>

const allowCors = (res: Response): void => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
}

/** POST /analytics/events: stores one anonymous event from a browser that opted in. */
export const analyticsEventsHandler = (env: Env = process.env) => {
  const handler = async (req: Request, res: Response): Promise<void> => {
    allowCors(res)
    if (!analyticsEventsEnabled(env)) {
      res.status(404).json({ error: 'not found' })
      return
    }
    const event = parseIncomingEvent(req.body)
    if (event === null) {
      res.status(400).json({ error: 'invalid event' })
      return
    }
    try {
      await insertEvent(db(), event)
    } catch {
      res.status(503).json({ error: 'could not store the event' })
      return
    }
    res.status(204).end()
  }
  const preflight = (_req: Request, res: Response): void => {
    allowCors(res)
    res.status(204).end()
  }
  return Object.assign(handler, { preflight })
}
