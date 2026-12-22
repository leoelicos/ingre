/*
 * D.6: sends one anonymous event to the server, only when the 'analytics' flag is on
 * and the person opted in. Free text (query, item) never leaves the device.
 */
import { APP_MODE, GRAPHQL_URL_OVERRIDE } from '../../appMode'
import { isEnabled, resolveFlags } from '../flags/flags'
import { hasAnalyticsConsent } from './consent'
import type { LoggedEvent } from './events'

const FREE_TEXT = ['query', 'item']

export interface RemotePayload {
  readonly name: string
  readonly at: string
  readonly props: Readonly<Record<string, string | number | boolean>>
  readonly consent: true
}

export const toRemotePayload = (event: LoggedEvent): RemotePayload => ({
  name: event.name,
  at: event.at,
  props: Object.fromEntries(
    Object.entries(event.props).filter(([key]) => !FREE_TEXT.includes(key))
  ),
  consent: true
})

/** The GraphQL endpoint (same rule as App.tsx), without importing App. */
export const graphqlUrl = (mode: string, override: string): string => {
  if (override !== '') return override
  return mode === 'production'
    ? 'https://ingre-backend.onrender.com/graphql'
    : 'http://localhost:3001/graphql'
}

/** The events endpoint beside the GraphQL one. */
export const analyticsEndpoint = (graphqlUrl: string): string =>
  graphqlUrl.replace(/\/graphql$/, '') + '/analytics/events'

/** Whether this device may send events now. */
export const remoteSendingAllowed = (): boolean =>
  isEnabled('analytics', resolveFlags('')) && hasAnalyticsConsent()

/** Sends one event. Never throws: analytics must never break the app. */
export const sendRemote = async (event: LoggedEvent): Promise<void> => {
  try {
    if (!remoteSendingAllowed()) return
    await fetch(analyticsEndpoint(graphqlUrl(APP_MODE, GRAPHQL_URL_OVERRIDE)), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(toRemotePayload(event)),
      keepalive: true
    })
  } catch {
    /* offline or blocked: the event stays in the local log only */
  }
}
