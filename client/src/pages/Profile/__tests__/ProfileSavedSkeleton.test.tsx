import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing'
import { MemoryRouter } from 'react-router-dom'
import { logIn } from '../../../test/providers'
import { savedQuery } from '../../../test/savedMocks'
import { AuthProvider } from '../../../utils/auth/AuthContext'
import { ProfilePage } from '../ProfilePage'

const show = () =>
  render(
    <MockedProvider mocks={[savedQuery([])]}>
      <MemoryRouter initialEntries={['/profile']}>
        <AuthProvider>
          <ProfilePage />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>
  )

describe('Profile saved recipes while loading (A.17)', () => {
  beforeEach(() => {
    localStorage.clear()
    logIn(false)
  })

  it('Scenario: flag off, no skeleton while loading', () => {
    window.history.pushState({}, '', '/profile')
    show()
    expect(screen.queryAllByTestId('saved-skeleton-row')).toHaveLength(0)
  })

  it('Scenario: flag on, skeleton rows while loading, then the saved list', async () => {
    window.history.pushState({}, '', '/profile?flags=optimistic')
    show()
    expect(screen.getAllByTestId('saved-skeleton-row')).toHaveLength(3)
    expect(await screen.findByText(/No saved recipes yet/)).toBeInTheDocument()
    expect(screen.queryAllByTestId('saved-skeleton-row')).toHaveLength(0)
  })
})
