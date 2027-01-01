import { fireEvent, render, screen, within } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing'
import type { MockedResponse } from '@apollo/client/testing'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { Header } from '../components/Header'
import { ListPage } from '../pages/List/ListPage'
import { AuthProvider, useAuthContext } from '../utils/auth/AuthContext'
import { ExploreProvider } from '../utils/explore/ExploreContext'
import { GuestsProvider } from '../utils/guests/GuestsContext'
import { StoreProvider } from '../utils/state/GlobalState'
import { newCopy } from '../utils/balance/copies'
import type { RecipeCopy } from '../utils/balance/copies'
import { COPIES_KEY, parseCopies } from '../utils/storage/shoppingState'
import { fakeObserver } from './observer'

/* Shared helpers for the list page tests: the page in its providers, and its parts. */

const TOKEN = `e30.${btoa(
  JSON.stringify({
    data: { firstName: 'Ada', email: 'a@b.c', _id: '1', pro: false },
    exp: Date.now() / 1000 + 3600
  })
)}.sig`

const PretendLogin = () => {
  const [, dispatch] = useAuthContext()
  return (
    <button
      type="button"
      onClick={() => dispatch({ type: 'LOGIN', data: TOKEN })}
    >
      Pretend login
    </button>
  )
}

const Where = () => {
  const { pathname, search } = useLocation()
  return <output aria-label="where">{`${pathname}${search}`}</output>
}

/**
 * The header and the list page at `path`, with a way to sign in and see the URL. A stand-in
 * IntersectionObserver lets tests move sections in and out of view.
 */
export const renderList = (
  path = '/',
  mocks: readonly MockedResponse[] = []
) => {
  fakeObserver()
  return render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <StoreProvider>
            <ExploreProvider>
              <GuestsProvider>
                <Header />
                <PretendLogin />
                <Routes>
                  <Route
                    path="/"
                    element={<ListPage />}
                  />
                  <Route
                    path="*"
                    element={<p>Elsewhere</p>}
                  />
                </Routes>
                <Where />
              </GuestsProvider>
            </ExploreProvider>
          </StoreProvider>
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>
  )
}

/** Picks recipes before render: their copies at 2 portions (#182). */
export const pick = (...ids: string[]) =>
  localStorage.setItem(COPIES_KEY, JSON.stringify(ids.map((id) => newCopy(id))))

/** The chip's list item, found by catalogue id. */
export const chip = (id: string, scope = 'chip'): HTMLElement => {
  const found = document.querySelector<HTMLElement>(
    `[data-chip="${id}"][data-scope="${scope}"]`
  )
  if (found === null) throw new Error(`no chip ${id} in ${scope}`)
  return found
}
/** How many chips for `id` show in a scope: "chip" (Ingredients), "extra" or "row-<id>". */
export const hasChipEl = (id: string, scope = 'chip') =>
  document.querySelectorAll(`[data-chip="${id}"][data-scope="${scope}"]`).length
/** The chip's checkbox (#192): its spoken label is a comma list. */
export const toggleOf = (id: string, scope = 'chip'): HTMLElement =>
  within(chip(id, scope)).getByRole('checkbox', { name: /, / })
/** The chip's visible part (#192): the `<label>` wrapping its checkbox. */
export const chipBox = (id: string, scope = 'chip'): HTMLElement => {
  const label = toggleOf(id, scope).closest('label')
  if (label === null) throw new Error(`no label for ${id}`)
  return label
}
/** The chip's chevron. */
export const chevronOf = (id: string, scope = 'chip'): HTMLElement =>
  within(chip(id, scope)).getByRole('button', { name: / details$/ })
export const chipOrder = (scope = 'chip') =>
  Array.from(document.querySelectorAll(`[data-scope="${scope}"]`), (el) =>
    el.getAttribute('data-chip')
  )
/** The category heading a chip sits under. */
export const groupOf = (id: string, scope = 'chip') =>
  chip(id, scope).closest('[role="group"]')?.querySelector('h3')?.textContent
export const panel = (name: string) => screen.getByRole('group', { name })
export const region = (name: string) => screen.getByRole('region', { name })
export const recipes = () => within(region('Recipes'))
/** "Add recipe", in the Recipes header: opens the Explore sheet. */
export const addRecipe = () =>
  screen.getByRole('button', { name: 'Add recipe' })
/** "Add pantry item", in the Ingredients header: opens the Extra sheet. */
export const addPantryItem = () =>
  screen.getByRole('button', { name: 'Add pantry item' })
/** A recipe's full-screen view, named by the recipe title. */
export const recipeView = (title: string) =>
  within(screen.getByRole('dialog', { name: title }))

/** Closes a recipe's full-screen view with its Close button. */
export const closeRecipeView = (title: string) =>
  fireEvent.click(
    recipeView(title).getByRole('button', { name: 'Close ' + title })
  )

export const sheet = (name: string) => screen.queryByRole('dialog', { name })
/** Opens Explore from "Add recipe". */
export const openExplore = () => fireEvent.click(addRecipe())
/** Explore's sheet (#192), opened from "Add recipe" first when it is shut. */
export const explore = () => {
  if (sheet('Explore') === null) fireEvent.click(addRecipe())
  return within(screen.getByRole('dialog', { name: 'Explore' }))
}
/** The Extra sheet (#192), opened from "Add pantry item" first when it is shut. */
export const extra = () => {
  if (sheet('Extra') === null) fireEvent.click(addPantryItem())
  return within(screen.getByRole('dialog', { name: 'Extra' }))
}
/** Closes whichever sheet is open with its ✕. */
export const closeSheet = () =>
  fireEvent.click(
    screen.getByRole('button', { name: /^Close (Explore|Extra)$/ })
  )
export const searchBox = () =>
  explore().getByRole('searchbox', { name: 'Search ingredients and recipes' })
/** Picks a recipe from Explore's browse list. */
export const pickFromExplore = (name: string) =>
  explore().getByRole('button', { name })

/** The stored copies (#182). */
export const storedCopies = (): RecipeCopy[] =>
  parseCopies(JSON.parse(localStorage.getItem(COPIES_KEY) ?? '[]')) ?? []
/** The picked recipe ids, from the stored copies. */
export const pickedIds = (): string[] =>
  storedCopies().map((copy) => copy.recipeId)
/** Ticks a recipe in Explore's sheet, then closes the sheet (#192). */
export const pickInExplore = (name: string) => {
  fireEvent.click(pickFromExplore(name))
  closeSheet()
}
