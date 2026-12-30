import '@testing-library/jest-dom'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe, toHaveNoViolations } from 'jest-axe'
import { MockedProvider } from '@apollo/client/testing'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../../../utils/auth/AuthContext'
import {
  CONSENT_KEY,
  DECLINED_KEY,
  hasAnalyticsConsent
} from '../../../utils/analytics/consent'
import { FLAGS_KEY } from '../../../utils/flags/flags'
import { ProfilePage } from '../ProfilePage'

expect.extend(toHaveNoViolations)

const renderProfile = () =>
  render(
    <MockedProvider mocks={[]}>
      <MemoryRouter initialEntries={['/profile?tab=privacy']}>
        <AuthProvider>
          <ProfilePage />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>
  )

const flagOn = () =>
  localStorage.setItem(FLAGS_KEY, JSON.stringify(['analytics']))

const section = () =>
  screen.queryByRole('region', { name: 'Anonymous usage sharing' })

describe('Profile: anonymous usage sharing (D.6)', () => {
  beforeEach(() => localStorage.clear())

  it('is hidden while the analytics flag is off', () => {
    renderProfile()
    expect(section()).toBeNull()
  })

  it('is hidden while the flag is off, even after an earlier choice', () => {
    localStorage.setItem(CONSENT_KEY, 'true')
    renderProfile()
    expect(section()).toBeNull()
  })

  it('shows "You do not share usage." before any choice, and shares on request', async () => {
    const user = userEvent.setup()
    flagOn()
    renderProfile()
    const sharing = within(section() as HTMLElement)
    expect(sharing.getByText('You do not share usage.')).toBeInTheDocument()
    const button = sharing.getByRole('button', {
      name: 'Share anonymous usage'
    })
    expect(button.className).toContain('min-h-[44px]')
    await user.click(button)
    expect(hasAnalyticsConsent()).toBe(true)
    expect(sharing.getByText('You share anonymous usage.')).toBeInTheDocument()
    expect(
      sharing.getByRole('button', { name: 'Stop sharing' })
    ).toBeInTheDocument()
  })

  it('shows an earlier refusal, and lets the person share again', async () => {
    const user = userEvent.setup()
    flagOn()
    localStorage.setItem(DECLINED_KEY, 'true')
    renderProfile()
    const sharing = within(section() as HTMLElement)
    expect(sharing.getByText('You do not share usage.')).toBeInTheDocument()
    await user.click(
      sharing.getByRole('button', { name: 'Share anonymous usage' })
    )
    expect(hasAnalyticsConsent()).toBe(true)
    expect(localStorage.getItem(DECLINED_KEY)).toBeNull()
  })

  it('stops sharing for someone who opted in', async () => {
    const user = userEvent.setup()
    flagOn()
    localStorage.setItem(CONSENT_KEY, 'true')
    renderProfile()
    const sharing = within(section() as HTMLElement)
    expect(sharing.getByText('You share anonymous usage.')).toBeInTheDocument()
    await user.click(sharing.getByRole('button', { name: 'Stop sharing' }))
    expect(hasAnalyticsConsent()).toBe(false)
    expect(localStorage.getItem(DECLINED_KEY)).toBe('true')
    expect(sharing.getByText('You do not share usage.')).toBeInTheDocument()
  })

  it('has no axe violations', async () => {
    flagOn()
    const { container } = renderProfile()
    expect(await axe(container)).toHaveNoViolations()
  })
})
