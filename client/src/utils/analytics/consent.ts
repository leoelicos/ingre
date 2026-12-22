/** D.6: the person's opt-in to sending anonymous usage events. Off until they say yes. */
export const CONSENT_KEY = 'ingre.analytics.consent'

export const hasAnalyticsConsent = (storage: Storage = localStorage): boolean =>
  storage.getItem(CONSENT_KEY) === 'true'

export const setAnalyticsConsent = (
  consent: boolean,
  storage: Storage = localStorage
): void => {
  try {
    if (consent) storage.setItem(CONSENT_KEY, 'true')
    else storage.removeItem(CONSENT_KEY)
  } catch {
    /* private mode: consent stays off */
  }
}
