/** D.6: the person's opt-in to sending anonymous usage events. Off until they say yes. */
export const CONSENT_KEY = 'ingre.analytics.consent'

/** Set to 'true' when the person said no, so the prompt is not asked again. */
export const DECLINED_KEY = 'ingre.analytics.consent.declined'

/** yes: opted in; no: declined; unset: not asked or not answered yet. */
export type ConsentChoice = 'yes' | 'no' | 'unset'

export const hasAnalyticsConsent = (storage: Storage = localStorage): boolean =>
  storage.getItem(CONSENT_KEY) === 'true'

const listeners = new Set<() => void>()

const notify = (): void => {
  for (const listener of [...listeners]) listener()
}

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
  notify()
}

const read = (key: string, storage: Storage): string | null => {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

/** The saved choice: the prompt and the Profile control both read it from here. */
export const readConsentChoice = (
  storage: Storage = localStorage
): ConsentChoice => {
  if (read(CONSENT_KEY, storage) === 'true') return 'yes'
  return read(DECLINED_KEY, storage) === 'true' ? 'no' : 'unset'
}

/** Saves yes or no (and the declined marker), then tells every mounted reader. */
export const saveConsentChoice = (
  next: 'yes' | 'no',
  storage: Storage = localStorage
): void => {
  setAnalyticsConsent(next === 'yes', storage)
  try {
    if (next === 'no') storage.setItem(DECLINED_KEY, 'true')
    else storage.removeItem(DECLINED_KEY)
  } catch {
    /* private mode */
  }
  notify()
}

/**
 * Calls `listener` when the choice changes in this tab, or in another tab (the
 * browser's "storage" event). Returns the unsubscribe.
 */
export const subscribeConsent = (listener: () => void): (() => void) => {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === null ||
      event.key === CONSENT_KEY ||
      event.key === DECLINED_KEY
    )
      listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}
