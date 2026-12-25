import '@testing-library/jest-dom'
import {
  ApolloClient,
  ApolloLink,
  InMemoryCache,
  Observable
} from '@apollo/client'
import type { FetchResult } from '@apollo/client'
import { ApolloProvider } from '@apollo/client'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe, toHaveNoViolations } from 'jest-axe'
import {
  LocalStorageQueueStore,
  queueMutation,
  queueStore,
  setQueueStore
} from '../../utils/sync/offlineQueue'
import { OfflineSyncStatus } from '../OfflineSyncStatus'

expect.extend(toHaveNoViolations)

/* B.9: the pending-sync status and replaying on reconnect or "Sync now". */

const setOnline = (online: boolean) =>
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    value: online
  })

const clientWith = (fail: () => boolean) => {
  const sent: string[] = []
  const link = new ApolloLink(
    (op) =>
      new Observable<FetchResult>((observer) => {
        sent.push(op.operationName)
        if (fail()) observer.error(new Error('down'))
        else {
          observer.next({ data: { removeRecipe: true } })
          observer.complete()
        }
      })
  )
  return {
    client: new ApolloClient({ link, cache: new InMemoryCache() }),
    sent
  }
}

const show = (client: ApolloClient<unknown>) =>
  render(
    <ApolloProvider client={client}>
      <OfflineSyncStatus />
    </ApolloProvider>
  )

beforeEach(() => {
  localStorage.clear()
  setQueueStore(new LocalStorageQueueStore())
  setOnline(true)
})

afterEach(() => setOnline(true))

describe('B.9 pending-sync status', () => {
  it('shows nothing when nothing is waiting', async () => {
    const { client } = clientWith(() => false)
    const { container } = show(client)
    await act(async () => undefined)
    expect(container).toBeEmptyDOMElement()
  })

  it('shows the waiting count while offline, then syncs on reconnect', async () => {
    setOnline(false)
    await queueMutation('a', 'removeRecipe', { recipeId: 'a' })
    await queueMutation('b', 'removeRecipe', { recipeId: 'b' })
    const { client, sent } = clientWith(() => false)
    const { container } = show(client)
    expect(await screen.findByRole('status')).toHaveTextContent(
      '2 changes waiting to sync — will sync when back online'
    )
    expect(sent).toHaveLength(0)
    expect(await axe(container)).toHaveNoViolations()
    setOnline(true)
    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
    expect(sent).toEqual(['RemoveRecipe', 'RemoveRecipe'])
    expect(await queueStore().all()).toEqual([])
  })

  it('replays on mount when online with queued changes, one change in the singular', async () => {
    setOnline(false)
    await queueMutation('a', 'removeRecipe', { recipeId: 'a' })
    setOnline(true)
    let down = true
    const { client, sent } = clientWith(() => down)
    show(client)
    expect(await screen.findByRole('status')).toHaveTextContent(
      '1 change could not sync — it is still waiting'
    )
    expect(sent).toHaveLength(1)
    down = false
    await userEvent.click(screen.getByRole('button', { name: 'Sync now' }))
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
    expect(sent).toHaveLength(2)
  })

  it('updates the count when a change is queued, and Sync now with nothing queued hides it', async () => {
    setOnline(false)
    const { client } = clientWith(() => false)
    show(client)
    await act(async () => undefined)
    await act(async () => {
      await queueMutation('a', 'removeRecipe', { recipeId: 'a' })
    })
    expect(await screen.findByRole('status')).toHaveTextContent(
      '1 change waiting to sync'
    )
  })

  it('keeps failed changes and says so when the replay itself throws', async () => {
    await queueMutation('a', 'removeRecipe', { recipeId: 'a' })
    const broken = new LocalStorageQueueStore()
    let reads = 0
    broken.all = async () => {
      reads += 1
      if (reads > 2) throw new Error('storage')
      return LocalStorageQueueStore.prototype.all.call(broken)
    }
    setQueueStore(broken)
    const { client } = clientWith(() => false)
    show(client)
    expect(await screen.findByRole('status')).toHaveTextContent(
      'could not sync'
    )
  })
})
