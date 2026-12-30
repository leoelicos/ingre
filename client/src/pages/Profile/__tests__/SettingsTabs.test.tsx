import '@testing-library/jest-dom'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe, toHaveNoViolations } from 'jest-axe'
import { MockedProvider } from '@apollo/client/testing'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { AuthProvider } from '../../../utils/auth/AuthContext'
import { FLAGS, FLAGS_KEY, SERVER_FLAGS_KEY } from '../../../utils/flags/flags'
import { useFlag } from '../../../utils/flags/useFlag'
import { resetModelState } from '../../../utils/photoscan/modelStore'
import { GROUPED_FLAGS, FEATURE_GROUPS } from '../featureGroups'
import { nextTabIndex } from '../Tabs'
import { ProfilePage, tabFromParam } from '../ProfilePage'

expect.extend(toHaveNoViolations)

const Where = () => {
  const { search } = useLocation()
  return <output aria-label="where">{search}</output>
}

const HouseholdProbe = () => (
  <output aria-label="household">{useFlag('household') ? 'on' : 'off'}</output>
)

const renderProfile = (path = '/profile') =>
  render(
    <MockedProvider mocks={[]}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <ProfilePage />
          <Where />
          <HouseholdProbe />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>
  )

const tab = (name: string) => screen.getByRole('tab', { name })

beforeEach(() => {
  localStorage.clear()
  resetModelState()
  Object.defineProperty(globalThis, 'caches', {
    configurable: true,
    value: undefined
  })
})

describe('Settings tabs on Profile', () => {
  it('shows five tabs, Account selected, with Account and Saved recipes', () => {
    renderProfile()
    const list = screen.getByRole('tablist', { name: 'Settings sections' })
    expect(
      within(list)
        .getAllByRole('tab')
        .map((one) => one.textContent)
    ).toEqual(['Account', 'Appearance', 'Features', 'AI & Models', 'Privacy'])
    expect(tab('Account')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('region', { name: 'Account' })).toBeVisible()
    expect(screen.getByRole('region', { name: 'Saved recipes' })).toBeVisible()
    expect(screen.queryByRole('form', { name: 'Preferences' })).toBeNull()
  })

  it('opens the tab named in ?tab=, and Account for an unknown one', () => {
    renderProfile('/profile?tab=ai')
    expect(tab('AI & Models')).toHaveAttribute('aria-selected', 'true')
    expect(
      screen.getByRole('heading', { name: 'AI & Models', level: 2 })
    ).toBeVisible()
    expect(tabFromParam('nope')).toBe('account')
    expect(tabFromParam(null)).toBe('account')
  })

  it('moves between tabs with the arrow keys, Home and End, and updates the address', async () => {
    const user = userEvent.setup()
    renderProfile()
    tab('Account').focus()
    await user.keyboard('{ArrowRight}')
    expect(tab('Appearance')).toHaveFocus()
    expect(tab('Appearance')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText('where')).toHaveTextContent('?tab=appearance')
    expect(screen.getByRole('form', { name: 'Preferences' })).toBeVisible()
    expect(screen.getByRole('region', { name: 'Language' })).toBeVisible()
    await user.keyboard('{End}')
    expect(tab('Privacy')).toHaveFocus()
    expect(
      screen.getByRole('link', { name: 'Privacy policy' })
    ).toHaveAttribute('href', '/privacy')
    await user.keyboard('{ArrowRight}')
    expect(tab('Account')).toHaveFocus()
    expect(screen.getByLabelText('where')).toHaveTextContent(/^$/)
    await user.keyboard('{ArrowLeft}')
    expect(tab('Privacy')).toHaveFocus()
    await user.keyboard('{Home}')
    expect(tab('Account')).toHaveFocus()
    await user.keyboard('x')
    expect(tab('Account')).toHaveFocus()
    expect(nextTabIndex('Tab', 0, 3)).toBeNull()
  })

  it('has no axe violations on any tab', async () => {
    const user = userEvent.setup()
    const { container } = renderProfile()
    for (const name of [
      'Account',
      'Appearance',
      'Features',
      'AI & Models',
      'Privacy'
    ]) {
      await user.click(tab(name))
      expect(await axe(container)).toHaveNoViolations()
    }
  })
})

describe('Settings: Features', () => {
  it('groups every flag exactly once', () => {
    const grouped = FEATURE_GROUPS.flatMap((group) => GROUPED_FLAGS[group])
    expect([...grouped].sort()).toEqual([...FLAGS].sort())
  })

  it('turns a feature on and off live, as a Settings user attribute', async () => {
    const user = userEvent.setup()
    renderProfile('/profile?tab=features')
    expect(screen.getByLabelText('household')).toHaveTextContent('off')
    const cooking = screen.getByRole('tablist', { name: 'Feature groups' })
    expect(within(cooking).getAllByRole('tab')).toHaveLength(4)
    await user.click(
      within(cooking).getByRole('tab', { name: 'Pantry & Lists' })
    )
    const household = screen.getByRole('switch', { name: 'Household list' })
    expect(household).toHaveAttribute('aria-checked', 'false')
    expect(household).toHaveTextContent('Off')
    await user.click(household)
    expect(household).toHaveAttribute('aria-checked', 'true')
    expect(household).toHaveTextContent('On')
    expect(localStorage.getItem(FLAGS_KEY)).toBe('["household"]')
    expect(screen.getByLabelText('household')).toHaveTextContent('on')
    await user.click(household)
    expect(screen.getByLabelText('household')).toHaveTextContent('off')
  })

  it('shows a server flag as on, lets this device opt out, and resets all', async () => {
    const user = userEvent.setup()
    localStorage.setItem(SERVER_FLAGS_KEY, JSON.stringify(['cards']))
    renderProfile('/profile?tab=features')
    const cards = screen.getByRole('switch', { name: 'Recipe cards' })
    expect(cards).toHaveAttribute('aria-checked', 'true')
    expect(
      screen.getByText(/On for everyone from the server/)
    ).toBeInTheDocument()
    await user.click(cards)
    expect(cards).toHaveAttribute('aria-checked', 'false')
    await user.click(screen.getByRole('button', { name: 'Reset all features' }))
    expect(cards).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('status', { name: '' })).toBeDefined()
    expect(screen.getByText('Features reset.')).toBeInTheDocument()
  })
})
