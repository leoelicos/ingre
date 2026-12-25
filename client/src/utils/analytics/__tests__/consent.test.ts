import {
  CONSENT_KEY,
  DECLINED_KEY,
  hasAnalyticsConsent,
  readConsentChoice,
  saveConsentChoice,
  setAnalyticsConsent,
  subscribeConsent
} from '../consent'

beforeEach(() => localStorage.clear())

/** A Storage whose every call throws, as in some private-mode browsers. */
const blocked = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
  removeItem: () => {
    throw new Error('blocked')
  }
} as unknown as Storage

const fire = (key: string | null) =>
  window.dispatchEvent(new StorageEvent('storage', { key }))

describe('readConsentChoice', () => {
  it('is unset before any choice', () => {
    expect(readConsentChoice()).toBe('unset')
  })

  it('is yes once opted in, even if an old refusal is stored', () => {
    localStorage.setItem(DECLINED_KEY, 'true')
    saveConsentChoice('yes')
    expect(readConsentChoice()).toBe('yes')
    expect(localStorage.getItem(DECLINED_KEY)).toBeNull()
  })

  it('is no after a refusal', () => {
    saveConsentChoice('no')
    expect(readConsentChoice()).toBe('no')
    expect(hasAnalyticsConsent()).toBe(false)
  })

  it('is unset when storage cannot be read', () => {
    expect(readConsentChoice(blocked)).toBe('unset')
  })
})

describe('saveConsentChoice', () => {
  it('does not throw when storage cannot be written', () => {
    expect(() => saveConsentChoice('no', blocked)).not.toThrow()
    expect(() => saveConsentChoice('yes', blocked)).not.toThrow()
  })
})

describe('subscribeConsent', () => {
  it('hears changes made in this tab, until unsubscribed', () => {
    let calls = 0
    const stop = subscribeConsent(() => {
      calls += 1
    })
    setAnalyticsConsent(true)
    saveConsentChoice('no')
    expect(calls).toBe(3)
    stop()
    saveConsentChoice('yes')
    expect(calls).toBe(3)
  })

  it('hears consent changes from another tab, and ignores other keys', () => {
    let calls = 0
    const stop = subscribeConsent(() => {
      calls += 1
    })
    fire(CONSENT_KEY)
    fire(DECLINED_KEY)
    fire(null)
    expect(calls).toBe(3)
    fire('ingre.something.else')
    expect(calls).toBe(3)
    stop()
    fire(CONSENT_KEY)
    expect(calls).toBe(3)
  })
})
