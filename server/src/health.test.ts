import type { Request, Response } from 'express'
import { health } from './health'

/* B.1: GET /health answers 200 so a host (Render) can tell the API is up. */

describe('health', () => {
  it('returns 200 with status ok', () => {
    const res = { status: jest.fn(), json: jest.fn() }
    res.status.mockReturnValue(res)
    health({} as Request, res as unknown as Response)
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.json).toHaveBeenCalledWith({ status: 'ok' })
  })
})
