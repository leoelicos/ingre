import '@testing-library/jest-dom'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider, type MockedResponse } from '@apollo/client/testing'
import { MemoryRouter } from 'react-router-dom'
import { toHaveNoViolations } from 'jest-axe'
import { axe } from '../../../test/axe'
import { logIn } from '../../../test/providers'
import { savedQuery, savedRecipe } from '../../../test/savedMocks'
import {
  IMPORT_RECIPE,
  SAVE_RECIPE
} from '../../../lib/apollo/graphQL/mutations'
import { GET_IMPORT_JOB } from '../../../lib/apollo/graphQL/queries'
import { AuthProvider } from '../../../utils/auth/AuthContext'
import { FLAGS_KEY } from '../../../utils/flags/flags'
import type { RecipeInput } from '../../../types/payloads'
import { ImportPage, ImportScreen } from '../ImportPage'

expect.extend(toHaveNoViolations)

const URL_A = 'https://example.com/dahl'
const draft = {
  __typename: 'ImportDraft',
  name: 'Red lentil dahl',
  portions: 4,
  sourceUrl: URL_A,
  steps: ['Fry the onion.', 'Simmer for 20 minutes.'],
  ingredients: [
    {
      __typename: 'ImportDraftIngredient',
      name: 'red lentils',
      quantity: 200,
      measure: 'g'
    },
    {
      __typename: 'ImportDraftIngredient',
      name: 'water',
      quantity: 1.5,
      measure: 'cup'
    }
  ]
}
const job = (status: string, extra: object = {}) => ({
  __typename: 'ImportJob',
  _id: 'j1',
  url: URL_A,
  status,
  error: null,
  draft: null,
  ...extra
})
const started: MockedResponse = {
  request: { query: IMPORT_RECIPE, variables: { url: URL_A } },
  result: { data: { importRecipe: job('QUEUED') } }
}
/** One answer per ask; the last is given once more in case a poll lands as the page stops asking. */
const poll = (...jobs: object[]): MockedResponse[] =>
  [...jobs, ...jobs.slice(-1)].map((value) => ({
    request: { query: GET_IMPORT_JOB, variables: { id: 'j1' } },
    result: { data: { importJob: value } }
  }))
const importedRecipe = {
  ...savedRecipe('imported'),
  name: 'Red lentil dahl',
  libraryId: null
}
const saves = (seen: RecipeInput[]): MockedResponse => ({
  request: { query: SAVE_RECIPE },
  variableMatcher: (variables: Record<string, unknown>) => {
    seen.push(variables['input'] as RecipeInput)
    return true
  },
  result: { data: { saveRecipe: importedRecipe } }
})

const renderScreen = (
  mocks: MockedResponse[],
  ui = <ImportScreen pollMs={20} />
) =>
  render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter>
        <AuthProvider>{ui}</AuthProvider>
      </MemoryRouter>
    </MockedProvider>
  )

const address = () =>
  screen.getByRole('textbox', { name: 'Recipe page address' })
const importIt = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(address(), URL_A)
  await user.click(screen.getByRole('button', { name: 'Import recipe' }))
}

beforeEach(() => {
  localStorage.clear()
  logIn(false)
})

describe('Import a recipe (A.4)', () => {
  it('paste a URL, watch it queue and run, check the draft, then save it', async () => {
    const user = userEvent.setup()
    const seen: RecipeInput[] = []
    renderScreen([
      savedQuery([savedRecipe('dahl')]),
      started,
      ...poll(job('QUEUED'), job('RUNNING'), job('DONE', { draft })),
      saves(seen)
    ])
    expect(
      screen.getByRole('heading', { name: 'Import a recipe', level: 1 })
    ).toBeVisible()
    expect(screen.getByText('None yet.')).toBeVisible()
    await importIt(user)
    const status = screen.getByRole('status')
    expect(await within(status).findByText('Waiting to start…')).toBeVisible()
    expect(await within(status).findByText('Reading the page…')).toBeVisible()
    // the page is never blocked: the button is off only while the job runs
    expect(
      screen.getByRole('button', { name: 'Import recipe' })
    ).toHaveAttribute('aria-disabled', 'true')
    const check = await screen.findByRole('region', {
      name: 'Check the recipe'
    })
    expect(
      within(status).getByText('The recipe is ready to check below.')
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Import recipe' })
    ).not.toHaveAttribute('aria-disabled')
    expect(
      within(check).getByRole('textbox', { name: 'Recipe name' })
    ).toHaveValue('Red lentil dahl')
    expect(
      within(check).getByRole('textbox', { name: 'Amount of ingredient 1' })
    ).toHaveValue('200')
    expect(
      within(check).getByRole('textbox', { name: 'Unit of ingredient 2' })
    ).toHaveValue('cup')
    expect(within(check).getByText('Simmer for 20 minutes.')).toBeVisible()
    expect(
      within(check).getByRole('link', { name: 'Open the page it came from' })
    ).toHaveAttribute('href', URL_A)
    expect(seen).toHaveLength(0) // nothing is saved yet

    await user.clear(
      within(check).getByRole('textbox', { name: 'Recipe name' })
    )
    await user.type(
      within(check).getByRole('textbox', { name: 'Recipe name' }),
      'Dahl'
    )
    await user.click(within(check).getByRole('button', { name: 'Save recipe' }))
    expect(
      await screen.findByText('Saved Red lentil dahl to your recipes.')
    ).toBeVisible()
    expect(seen).toHaveLength(1)
    expect(seen[0]).toMatchObject({
      name: 'Dahl',
      portions: 4,
      instructions: `1. Fry the onion.\n2. Simmer for 20 minutes.\n\nSource: ${URL_A}`,
      libraryId: null,
      ingredients: [
        { name: 'red lentils', quantity: 200, measure: 'g' },
        { name: 'water', quantity: 1.5, measure: 'cup' }
      ]
    })
    expect(
      screen.queryByRole('region', { name: 'Check the recipe' })
    ).toBeNull()
    const list = screen.getByRole('region', { name: 'Recipes you imported' })
    expect(within(list).getByText('Red lentil dahl')).toBeVisible()
    expect(within(list).queryByText('dahl')).toBeNull() // a library recipe is not an import
  })

  it('says why a page failed and offers typing the recipe in by hand', async () => {
    const user = userEvent.setup()
    renderScreen([
      savedQuery([]),
      started,
      ...poll(job('FAILED', { error: 'No recipe found on that page.' }))
    ])
    await importIt(user)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No recipe found on that page.'
    )
    await user.click(
      screen.getByRole('button', { name: 'Type the recipe in by hand' })
    )
    expect(screen.queryByRole('alert')).toBeNull()
    expect(
      screen.getByRole('region', { name: 'Check the recipe' })
    ).toBeVisible()
  })

  it('checks the by-hand draft, lets rows be added and removed, and can discard it', async () => {
    const user = userEvent.setup()
    renderScreen([savedQuery([])])
    await user.click(
      screen.getByRole('button', { name: 'Type the recipe in by hand' })
    )
    const save = () =>
      user.click(screen.getByRole('button', { name: 'Save recipe' }))
    await save()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Give the recipe a name.'
    )
    await user.type(
      screen.getByRole('textbox', { name: 'Recipe name' }),
      'Toast'
    )
    await save()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Add at least one ingredient with a name.'
    )
    await user.type(
      screen.getByRole('textbox', { name: 'Name of ingredient 1' }),
      'bread'
    )
    await user.clear(
      screen.getByRole('textbox', { name: 'Amount of ingredient 1' })
    )
    await save()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Every ingredient needs an amount above 0.'
    )
    await user.clear(screen.getByRole('textbox', { name: 'Servings' }))
    await user.type(screen.getByRole('textbox', { name: 'Servings' }), '0')
    await save()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Servings must be a whole number from 1 to 100.'
    )

    await user.click(screen.getByRole('button', { name: 'Add an ingredient' }))
    await user.type(
      screen.getByRole('textbox', { name: 'Unit of ingredient 2' }),
      'g'
    )
    expect(
      screen.getByRole('textbox', { name: 'Name of ingredient 2' })
    ).toBeVisible()
    await user.click(
      screen.getByRole('button', { name: 'Remove ingredient 2' })
    )
    expect(
      screen.queryByRole('textbox', { name: 'Name of ingredient 2' })
    ).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Discard' }))
    expect(
      screen.queryByRole('region', { name: 'Check the recipe' })
    ).toBeNull()
  })

  it("shows the server's clear message for an address it refuses", async () => {
    const user = userEvent.setup()
    renderScreen([
      savedQuery([]),
      {
        request: { query: IMPORT_RECIPE, variables: { url: URL_A } },
        result: {
          errors: [{ message: 'That address is not a public website.' }]
        }
      }
    ])
    await importIt(user)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That address is not a public website.'
    )
    expect(
      screen.getByRole('button', { name: 'Import recipe' })
    ).not.toHaveAttribute('aria-disabled')
  })

  it('keeps the draft and says so when saving fails', async () => {
    const user = userEvent.setup()
    renderScreen([
      savedQuery([]),
      started,
      ...poll(job('DONE', { draft })),
      {
        request: { query: SAVE_RECIPE },
        variableMatcher: () => true,
        error: new Error('offline')
      }
    ])
    await importIt(user)
    await screen.findByRole('region', { name: 'Check the recipe' })
    await user.click(screen.getByRole('button', { name: 'Save recipe' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save the recipe. Try again.'
    )
    expect(screen.getByRole('textbox', { name: 'Recipe name' })).toHaveValue(
      'Red lentil dahl'
    )
  })

  it('has no axe violations: the form, a failed import, and the draft being checked', async () => {
    const user = userEvent.setup()
    const { container } = renderScreen([
      savedQuery([]),
      started,
      ...poll(job('DONE', { draft }))
    ])
    expect(await axe(container)).toHaveNoViolations()
    await importIt(user)
    await screen.findByRole('region', { name: 'Check the recipe' })
    expect(await axe(container)).toHaveNoViolations()
    await user.clear(screen.getByRole('textbox', { name: 'Recipe name' }))
    await user.click(screen.getByRole('button', { name: 'Save recipe' }))
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(await axe(container)).toHaveNoViolations()
  })

  it('needs an account', () => {
    localStorage.clear()
    renderScreen([])
    expect(screen.getByRole('link', { name: /^Log\s+in$/ })).toBeVisible()
    expect(
      screen.queryByRole('textbox', { name: 'Recipe page address' })
    ).toBeNull()
  })
})

describe('the /import route flag (A.4)', () => {
  it('is hidden until recipeimport is switched on', () => {
    renderScreen([savedQuery([])], <ImportPage />)
    expect(screen.getByText('Page Not Found')).toBeVisible()
  })

  it('shows the page once the flag is on', () => {
    localStorage.setItem(FLAGS_KEY, JSON.stringify(['recipeimport']))
    renderScreen([savedQuery([])], <ImportPage />)
    expect(
      screen.getByRole('heading', { name: 'Import a recipe', level: 1 })
    ).toBeVisible()
    expect(document.title).toBe('Import a recipe')
  })
})
