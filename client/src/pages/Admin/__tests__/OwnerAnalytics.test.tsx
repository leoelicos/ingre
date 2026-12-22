import '@testing-library/jest-dom'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { logIn } from '../../../test/providers'
import { EVENT_LOG_KEY } from '../../../utils/analytics/events'
import { AuthProvider } from '../../../utils/auth/AuthContext'
import { OwnerAnalytics } from '../OwnerAnalytics'

const show = () =>
  render(
    <MemoryRouter initialEntries={['/owner']}>
      <AuthProvider>
        <Routes>
          <Route
            path="/owner"
            element={<OwnerAnalytics />}
          />
          <Route
            path="/login"
            element={<p>Log in page</p>}
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  )

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()

describe('Feature: Owner analytics page (A.20)', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.pushState({}, '', '/owner')
    localStorage.setItem(
      EVENT_LOG_KEY,
      JSON.stringify([
        { name: 'ticket_added', at: daysAgo(1), props: { recipeId: 'dahl' } },
        { name: 'ticket_added', at: daysAgo(10), props: { recipeId: 'dahl' } },
        { name: 'recipe_viewed', at: daysAgo(2), props: { recipeId: 'dahl' } }
      ])
    )
  })

  it('Scenario: flag off, the page is not found', () => {
    logIn(false)
    show()
    expect(
      screen.queryByRole('heading', { name: 'Owner analytics' })
    ).toBeNull()
    expect(screen.getByRole('main')).toBeInTheDocument()
  })

  it('Scenario: flag on and signed out, it sends you to log in', () => {
    window.history.pushState({}, '', '/owner?flags=analytics')
    show()
    expect(screen.getByText('Log in page')).toBeInTheDocument()
  })

  it('Scenario: flag on and signed in, it shows lists created and recipes viewed for 7 and 30 days', () => {
    window.history.pushState({}, '', '/owner?flags=analytics')
    logIn(false)
    show()
    expect(
      screen.getByRole('heading', { name: 'Owner analytics' })
    ).toBeInTheDocument()
    const lists = screen.getByRole('row', { name: /Lists created/ })
    expect(
      within(lists)
        .getAllByRole('cell')
        .map((c) => c.textContent)
    ).toEqual(['1', '2'])
    const views = screen.getByRole('row', { name: /Recipes viewed/ })
    expect(
      within(views)
        .getAllByRole('cell')
        .map((c) => c.textContent)
    ).toEqual(['1', '1'])
  })
})
