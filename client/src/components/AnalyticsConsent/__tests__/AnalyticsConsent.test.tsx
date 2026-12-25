import { render, screen, fireEvent, act } from '@testing-library/react'
import AnalyticsConsent from '../AnalyticsConsent'
import {
  CONSENT_KEY,
  DECLINED_KEY,
  hasAnalyticsConsent,
  setAnalyticsConsent
} from '../../../utils/analytics/consent'
import { FLAGS_KEY } from '../../../utils/flags/flags'

beforeEach(() => localStorage.clear())

const flagOn = () =>
  localStorage.setItem(FLAGS_KEY, JSON.stringify(['analytics']))

const banner = () => screen.queryByRole('region', { name: /anonymous usage/i })

describe('AnalyticsConsent', () => {
  it('shows nothing while the analytics flag is off', () => {
    const { container } = render(<AnalyticsConsent />)
    expect(container.innerHTML).toBe('')
  })

  it('asks for opt-in when the flag is on and nothing was chosen', () => {
    flagOn()
    render(<AnalyticsConsent />)
    const prompt = screen.getByRole('region', { name: /anonymous usage/i })
    expect(prompt.className).toContain('bg-surface')
    expect(prompt.className).toContain('text-text')
    const share = screen.getByRole('button', { name: 'Share' })
    expect(share.className).toContain('min-h-[44px]')
    expect(share.className).toContain('focus-visible:focus-ring')
    expect(screen.getByRole('button', { name: 'No thanks' })).toBeTruthy()
  })

  it('disappears after Share, and stays gone on a re-render', () => {
    flagOn()
    const { rerender } = render(<AnalyticsConsent />)
    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    expect(hasAnalyticsConsent()).toBe(true)
    expect(banner()).toBeNull()
    rerender(<AnalyticsConsent />)
    expect(banner()).toBeNull()
  })

  it('disappears after No thanks, and stays gone on a re-render', () => {
    flagOn()
    const { rerender } = render(<AnalyticsConsent />)
    fireEvent.click(screen.getByRole('button', { name: 'No thanks' }))
    expect(hasAnalyticsConsent()).toBe(false)
    expect(localStorage.getItem(DECLINED_KEY)).toBe('true')
    expect(banner()).toBeNull()
    rerender(<AnalyticsConsent />)
    expect(banner()).toBeNull()
  })

  it('disappears when the choice is changed elsewhere, such as on Profile', () => {
    flagOn()
    render(<AnalyticsConsent />)
    expect(banner()).not.toBeNull()
    act(() => setAnalyticsConsent(true))
    expect(banner()).toBeNull()
  })

  it('follows a change made in another tab', () => {
    flagOn()
    render(<AnalyticsConsent />)
    localStorage.setItem(DECLINED_KEY, 'true')
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: DECLINED_KEY, newValue: 'true' })
      )
    })
    expect(banner()).toBeNull()
  })
})

describe('AnalyticsConsent on a later visit', () => {
  it('stays hidden after an earlier refusal', () => {
    flagOn()
    localStorage.setItem(DECLINED_KEY, 'true')
    render(<AnalyticsConsent />)
    expect(banner()).toBeNull()
  })

  it('stays hidden after an earlier opt-in', () => {
    flagOn()
    localStorage.setItem(CONSENT_KEY, 'true')
    render(<AnalyticsConsent />)
    expect(banner()).toBeNull()
  })
})
