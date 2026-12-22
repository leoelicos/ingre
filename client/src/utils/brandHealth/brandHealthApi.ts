/*
 * D.20: reads the brand health summary (key event counts) from GET /admin/brand-health,
 * sending the signed-in person's Firebase ID token. The server allows admins only.
 */
import { APP_MODE, GRAPHQL_URL_OVERRIDE } from '../../appMode'
import { firebaseIdToken } from '../auth/firebase'

export interface EventCount {
  readonly name: string
  readonly count: number
}

export interface BrandHealthSummary {
  readonly events: ReadonlyArray<EventCount>
  readonly total: number
}

export type BrandHealthResult =
  | { readonly status: 'ok'; readonly summary: BrandHealthSummary }
  | { readonly status: 'unauthorized' }
  | { readonly status: 'error' }

export type GetToken = () => Promise<string | null>

/** The GraphQL endpoint (same rule as App.tsx), without importing App. */
export const graphqlUrl = (mode: string, override: string): string => {
  if (override !== '') return override
  return mode === 'production'
    ? 'https://ingre-backend.onrender.com/graphql'
    : 'http://localhost:3001/graphql'
}

/** The brand health endpoint beside the GraphQL one. */
export const brandHealthEndpoint = (url: string): string =>
  url.replace(/\/graphql$/, '') + '/admin/brand-health'

export const BRAND_HEALTH_URL = brandHealthEndpoint(
  graphqlUrl(APP_MODE, GRAPHQL_URL_OVERRIDE)
)

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isCount = (value: unknown): value is EventCount =>
  isRecord(value) &&
  typeof value['name'] === 'string' &&
  typeof value['count'] === 'number'

/** The summary a response body holds, or null when it is not one. */
export const parseBrandHealth = (body: unknown): BrandHealthSummary | null => {
  if (!isRecord(body)) return null
  const { events, total } = body
  if (!Array.isArray(events) || typeof total !== 'number') return null
  if (!events.every(isCount)) return null
  return {
    events: events.map((e: EventCount) => ({ name: e.name, count: e.count })),
    total
  }
}

/** Loads the summary. Never throws. */
export const fetchBrandHealth = async (
  url: string = BRAND_HEALTH_URL,
  getToken: GetToken = firebaseIdToken
): Promise<BrandHealthResult> => {
  try {
    const token = await getToken()
    if (token === null) return { status: 'unauthorized' }
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` }
    })
    if ([401, 403, 404].includes(res.status)) return { status: 'unauthorized' }
    if (!res.ok) return { status: 'error' }
    const summary = parseBrandHealth(await res.json())
    return summary === null ? { status: 'error' } : { status: 'ok', summary }
  } catch {
    return { status: 'error' }
  }
}
