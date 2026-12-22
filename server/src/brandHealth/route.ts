/* D.20: GET /admin/brand-health, for admins only, behind BRAND_HEALTH=on. */
import type { Request, Response } from 'express'
import { db } from '../postgres/db'
import { defaultVerifier } from '../context'
import type { VerifyIdToken } from '../utils/firebase'
import { isAdmin } from './admin'
import { brandHealthEnabled, brandHealthSummary } from './summary'

type Env = Readonly<Record<string, string | undefined>>

const allowCors = (res: Response): void => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Authorization')
}

const bearerOf = (authorization: string | undefined): string | null =>
  authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length) || null
    : null

/** 200 with the counts for an admin; 401 not signed in; 403 signed in but not admin; 404 off. */
export const brandHealthHandler = (
  env: Env = process.env,
  verifier: () => VerifyIdToken | null = defaultVerifier
) => {
  const handler = async (req: Request, res: Response): Promise<void> => {
    allowCors(res)
    if (!brandHealthEnabled(env)) {
      res.status(404).json({ error: 'not found' })
      return
    }
    const token = bearerOf(req.headers.authorization)
    const checker = verifier()
    if (token === null || checker === null) {
      res.status(401).json({ error: 'sign in required' })
      return
    }
    let uid: string
    try {
      uid = (await checker(token)).uid
    } catch {
      res.status(401).json({ error: 'sign in required' })
      return
    }
    if (!isAdmin(uid, env)) {
      res.status(403).json({ error: 'admins only' })
      return
    }
    try {
      res.status(200).json(await brandHealthSummary(db()))
    } catch {
      res.status(503).json({ error: 'could not read the events' })
    }
  }
  const preflight = (_req: Request, res: Response): void => {
    allowCors(res)
    res.status(204).end()
  }
  return Object.assign(handler, { preflight })
}
