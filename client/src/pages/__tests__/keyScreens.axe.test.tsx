import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider, type MockedResponse } from '@apollo/client/testing'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { toHaveNoViolations } from 'jest-axe'
import { axe } from '../../test/axe'
import { logIn } from '../../test/providers'
import { savedQuery, savedRecipe } from '../../test/savedMocks'
import {
  AccountMenu,
  accountLabel
} from '../../components/AccountMenu/AccountMenu'
import { BottomNav } from '../../components/BottomNav/BottomNav'
import { Header } from '../../components/Header'
import { PageMain, SkipLink } from '../../components/SkipLink'
import { addFontAwesome } from '../../utils/addFontAwesome'
import { AuthProvider } from '../../utils/auth/AuthContext'
import { ExploreProvider } from '../../utils/explore/ExploreContext'
import { GuestsProvider } from '../../utils/guests/GuestsContext'
import { IdeasPage } from '../Ideas/IdeasPage'
import { ProfilePage } from '../Profile/ProfilePage'

expect.extend(toHaveNoViolations)
addFontAwesome()

/** A.12: the screens the other axe suites do not reach (Ideas, Profile, the account menu, the bottom bar and the page shell). */
const renderAt = (
  path: string,
  ui: React.ReactElement,
  mocks: readonly MockedResponse[] = []
) =>
  render(
    <MockedProvider mocks={[...mocks]}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <ExploreProvider>
            <GuestsProvider>
              <Routes>
                <Route
                  path="*"
                  element={ui}
                />
              </Routes>
            </GuestsProvider>
          </ExploreProvider>
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>
  )

beforeEach(() => localStorage.clear())

describe('Key screens accessibility (axe, A.12)', () => {
  it('Ideas, empty and with ideas listed, has no violations', async () => {
    const { container } = renderAt('/ideas', <IdeasPage />)
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.type(
      screen.getByRole('searchbox', { name: 'What do you have?' }),
      'carrots and flour'
    )
    expect(await axe(container)).toHaveNoViolations()
  })

  it('Profile, logged out, has no violations', async () => {
    const { container } = renderAt('/profile', <ProfilePage />)
    expect(await axe(container)).toHaveNoViolations()
  })

  it('Profile, logged in with a saved recipe, has no violations', async () => {
    logIn(false)
    const { container } = renderAt('/profile', <ProfilePage />, [
      savedQuery([savedRecipe('dahl')])
    ])
    await screen.findByText('1 saved recipe')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('the bottom bar has no violations on each tab', async () => {
    for (const path of ['/', '/#inventory', '/#cook', '/profile']) {
      const { container, unmount } = renderAt(path, <BottomNav />)
      expect(await axe(container)).toHaveNoViolations()
      unmount()
    }
  })

  it.each([false, true])(
    'the account menu, open, logged in %s, has no violations',
    async (loggedIn) => {
      if (loggedIn) logIn(false)
      renderAt('/', <AccountMenu loggedIn={loggedIn} />)
      await userEvent.click(
        screen.getByRole('button', { name: accountLabel() })
      )
      expect(screen.getAllByRole('menuitem').length).toBeGreaterThan(0)
      expect(await axe(document.body)).toHaveNoViolations()
    }
  )

  it('the page shell (skip link, header, one main, bottom bar) has no violations', async () => {
    const { container } = renderAt(
      '/profile',
      <>
        <SkipLink />
        <Header />
        <PageMain>
          <h1>Page</h1>
        </PageMain>
        <BottomNav />
      </>
    )
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(
      await axe(container, { rules: { region: { enabled: true } } })
    ).toHaveNoViolations()
  })
})
