import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { LocationProbe } from '../../../test/providers'
import { FLAGS_KEY } from '../../../utils/flags/flags'
import { library } from '../../../utils/library/recipeLibrary'
import { Method } from '../../List/RecipeRows'
import { CookPage } from '../CookPage'

/* A.2: the /cook/:id route, behind the cookmode flag, working from the recipe already in the app. */

const flagOn = () =>
  localStorage.setItem(FLAGS_KEY, JSON.stringify(['cookmode']))

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/cook/:id"
          element={<CookPage />}
        />
        <Route
          path="/"
          element={<p>Home</p>}
        />
      </Routes>
      <LocationProbe />
    </MemoryRouter>
  )

const first = library[0]
if (first === undefined) throw new Error('no recipes')

beforeEach(() => localStorage.clear())

it('is not found while the flag is off', () => {
  open(`/cook/${first.id}`)
  expect(screen.getByText('Page Not Found')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('is not found for a recipe that is not in the library', () => {
  flagOn()
  open('/cook/no-such-recipe')
  expect(screen.getByText('Page Not Found')).toBeInTheDocument()
})

it('shows the recipe with no network call, so it works offline once the app is loaded', () => {
  flagOn()
  const fetched = jest.spyOn(globalThis, 'fetch')
  open(`/cook/${first.id}`)
  expect(screen.getByRole('dialog', { name: first.name })).toBeInTheDocument()
  expect(screen.getByTestId('cook-step')).toHaveTextContent(
    first.method[0] ?? ''
  )
  expect(fetched).not.toHaveBeenCalled()
})

it('goes home when it is closed', () => {
  flagOn()
  open(`/cook/${first.id}`)
  screen.getByRole('button', { name: 'Close cook mode' }).click()
  expect(screen.getByTestId('location')).toHaveTextContent('/')
})

describe("the way in, from a recipe's method", () => {
  const method = () =>
    render(
      <MemoryRouter>
        <Method recipe={first} />
      </MemoryRouter>
    )

  it('is not offered while the flag is off', () => {
    method()
    expect(screen.queryByRole('link', { name: 'Open cook mode' })).toBeNull()
  })

  it('is a link to the recipe in cook mode when the flag is on', () => {
    flagOn()
    method()
    expect(
      screen.getByRole('link', { name: 'Open cook mode' })
    ).toHaveAttribute('href', `/cook/${first.id}`)
  })
})
