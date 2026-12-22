import { render, screen, fireEvent } from '@testing-library/react'
import AnalyticsConsent from '../AnalyticsConsent'
import {
  hasAnalyticsConsent,
  setAnalyticsConsent
} from '../../../utils/analytics/consent'
import { FLAGS_KEY } from '../../../utils/flags/flags'

beforeEach(() => localStorage.clear())

const flagOn = () =>
  localStorage.setItem(FLAGS_KEY, JSON.stringify(['analytics']))

describe('AnalyticsConsent', () => {
  it('shows nothing while the analytics flag is off', () => {
    const { container } = render(<AnalyticsConsent />)
    expect(container.innerHTML).toBe('')
  })

  it('asks for opt-in when the flag is on and nothing was chosen', () => {
    flagOn()
    render(<AnalyticsConsent />)
    expect(
      screen.getByRole('region', { name: /anonymous usage/i })
    ).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Share' }))
    expect(hasAnalyticsConsent()).toBe(true)
    expect(screen.getByRole('button', { name: 'Stop sharing' })).toBeTruthy()
  })

  it('records a refusal', () => {
    flagOn()
    render(<AnalyticsConsent />)
    fireEvent.click(screen.getByRole('button', { name: 'No thanks' }))
    expect(hasAnalyticsConsent()).toBe(false)
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Change' }))
    expect(screen.getByRole('button', { name: 'Share' })).toBeTruthy()
  })

  it('lets someone who opted in stop sharing', () => {
    flagOn()
    setAnalyticsConsent(true)
    render(<AnalyticsConsent />)
    fireEvent.click(screen.getByRole('button', { name: 'Stop sharing' }))
    expect(hasAnalyticsConsent()).toBe(false)
  })
})

describe('AnalyticsConsent on a later visit', () => {
  it('remembers a refusal', () => {
    flagOn()
    localStorage.setItem('ingre.analytics.consent.declined', 'true')
    render(<AnalyticsConsent />)
    expect(screen.getByRole('button', { name: 'Change' })).toBeTruthy()
  })
})
