import '@testing-library/jest-dom'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MockedProvider, type MockedResponse } from '@apollo/client/testing'
import { MemoryRouter } from 'react-router-dom'
import { logIn } from '../../../test/providers'
import { savedQuery } from '../../../test/savedMocks'
import { SAVE_RECIPE } from '../../../lib/apollo/graphQL/mutations'
import { AuthProvider } from '../../../utils/auth/AuthContext'
import { FLAGS_KEY } from '../../../utils/flags/flags'
import {
  LocalStorageQueueStore,
  queueStore,
  setQueueStore
} from '../../../utils/sync/offlineQueue'
import { ImportScreen } from '../ImportPage'

/* B.9: saving an imported recipe while offline waits in the offline queue. */

const setOnline = (online: boolean) =>
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    value: online
  })

const renderScreen = (mocks: MockedResponse[]) =>
  render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter>
        <AuthProvider>
          <ImportScreen pollMs={20} />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>
  )

const byHand = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(
    screen.getByRole('button', { name: 'Type the recipe in by hand' })
  )
  await user.type(screen.getByRole('textbox', { name: 'Recipe name' }), 'Toast')
  const names = screen.getByRole('textbox', { name: 'Name of ingredient 1' })
  await user.type(names, 'Bread')
}

const saveFails = (error: Error | null): MockedResponse => ({
  request: { query: SAVE_RECIPE },
  variableMatcher: () => true,
  ...(error === null
    ? { result: { errors: [{ message: 'no' }] as never } }
    : { error })
})

const kinds = async () => (await queueStore().all()).map((m) => m.kind)

beforeEach(() => {
  localStorage.clear()
  logIn(true)
  localStorage.setItem(
    FLAGS_KEY,
    JSON.stringify(['recipeimport', 'offlinesync'])
  )
  setQueueStore(new LocalStorageQueueStore())
  setOnline(true)
})
afterEach(() => setOnline(true))

describe('B.9 imported recipes offline', () => {
  it('flag on + offline: saving waits in the queue', async () => {
    const user = userEvent.setup()
    renderScreen([savedQuery([])])
    await byHand(user)
    setOnline(false)
    await user.click(screen.getByRole('button', { name: 'Save recipe' }))
    await waitFor(async () => expect(await kinds()).toEqual(['saveRecipe']))
    expect(
      screen.queryByRole('region', { name: 'Check the recipe' })
    ).toBeNull()
  })

  it('flag on + offline: a queue that cannot be written says the save failed', async () => {
    const user = userEvent.setup()
    const broken = new LocalStorageQueueStore()
    broken.put = async () => {
      throw new Error('quota')
    }
    setQueueStore(broken)
    renderScreen([savedQuery([])])
    await byHand(user)
    setOnline(false)
    await user.click(screen.getByRole('button', { name: 'Save recipe' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save the recipe. Try again.'
    )
  })

  it('flag on + online: a save that cannot reach the server waits in the queue', async () => {
    const user = userEvent.setup()
    renderScreen([savedQuery([]), saveFails(new Error('down'))])
    await byHand(user)
    await user.click(screen.getByRole('button', { name: 'Save recipe' }))
    await waitFor(async () => expect(await kinds()).toEqual(['saveRecipe']))
  })

  it('flag on + online: a refusal by the server is still reported', async () => {
    const user = userEvent.setup()
    renderScreen([savedQuery([]), saveFails(null)])
    await byHand(user)
    await user.click(screen.getByRole('button', { name: 'Save recipe' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save the recipe. Try again.'
    )
    expect(await kinds()).toEqual([])
  })
})
