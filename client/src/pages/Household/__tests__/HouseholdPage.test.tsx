import '@testing-library/jest-dom'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe, toHaveNoViolations } from 'jest-axe'
import { InMemoryCache } from '@apollo/client'
import { MockedProvider } from '@apollo/client/testing'
import type { MockedResponse } from '@apollo/client/testing'
import { MemoryRouter } from 'react-router-dom'
import {
  ADD_HOUSEHOLD_ITEM,
  CREATE_HOUSEHOLD,
  JOIN_HOUSEHOLD,
  LEAVE_HOUSEHOLD,
  REMOVE_HOUSEHOLD_ITEM,
  SET_HOUSEHOLD_ITEM_CHECKED
} from '../../../lib/apollo/graphQL/mutations'
import {
  GET_HOUSEHOLD,
  GET_HOUSEHOLD_ITEMS
} from '../../../lib/apollo/graphQL/queries'
import { logIn } from '../../../test/providers'
import { AuthProvider } from '../../../utils/auth/AuthContext'
import { FLAGS_KEY } from '../../../utils/flags/flags'
import { HOUSEHOLD_TYPE_POLICIES } from '../../../utils/household/householdCache'
import { POLL_INTERVAL_MS } from '../../../utils/household/useHousehold'
import { HouseholdPage } from '../HouseholdPage'

expect.extend(toHaveNoViolations)

/* A.3: a household shares one list; two clients stay in step by polling. */

const home = (memberCount = 1) => ({
  __typename: 'Household' as const,
  _id: 'h1',
  inviteCode: 'ABCD2345',
  memberCount
})
const item = (_id: string, name: string, checked = false) => ({
  __typename: 'HouseholdItem' as const,
  _id,
  name,
  ingredientId: null,
  checked
})
const MILK = item('i1', 'Milk')

const household = (value: ReturnType<typeof home> | null): MockedResponse => ({
  request: { query: GET_HOUSEHOLD },
  result: { data: { getHousehold: value } }
})
const items = (list: ReturnType<typeof item>[], delay = 0): MockedResponse => ({
  request: { query: GET_HOUSEHOLD_ITEMS },
  result: { data: { getHouseholdItems: list } },
  delay
})
const failing = (
  query: MockedResponse['request']['query']
): MockedResponse => ({
  request: { query },
  error: new Error('offline')
})

const renderPage = (mocks: readonly MockedResponse[]) =>
  render(
    <MockedProvider
      mocks={mocks}
      cache={new InMemoryCache({ typePolicies: HOUSEHOLD_TYPE_POLICIES })}
    >
      <MemoryRouter>
        <AuthProvider>
          <HouseholdPage />
        </AuthProvider>
      </MemoryRouter>
    </MockedProvider>
  )

const checkbox = (name: string) => screen.findByRole('checkbox', { name })

describe('Household lists (A.3)', () => {
  beforeEach(() => {
    localStorage.clear()
    localStorage.setItem(FLAGS_KEY, '["household"]')
    logIn(false)
  })
  afterEach(() => jest.useRealTimers())

  it('is off without the flag', () => {
    localStorage.clear()
    logIn(false)
    renderPage([])
    expect(screen.getByText('Page Not Found')).toBeInTheDocument()
  })

  it('asks a signed-out visitor to log in', () => {
    localStorage.removeItem('id_token')
    renderPage([])
    expect(
      screen.getByText('You need to be logged in to see this page.')
    ).toBeInTheDocument()
  })

  it('shows loading states while the server wakes, then the household and its list', async () => {
    renderPage([
      household(home(2)),
      items([MILK, item('i2', 'Bread', true)], 50)
    ])
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent(
      'Loading your household'
    )
    expect(await screen.findByText('Invite code')).toBeInTheDocument()
    expect(screen.getByText('ABCD2345')).toBeInTheDocument()
    expect(screen.getByText('2 people in this household')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Loading the list')
    expect(await checkbox('Milk')).not.toBeChecked()
    expect(await checkbox('Bread')).toBeChecked()
  })

  it('says so when the list is empty, and counts one person', async () => {
    renderPage([household(home(1)), items([])])
    expect(
      await screen.findByText('1 person in this household')
    ).toBeInTheDocument()
    expect(
      await screen.findByText('Nothing on the list yet.')
    ).toBeInTheDocument()
  })

  it('has no accessibility violations', async () => {
    const { container } = renderPage([household(home(2)), items([MILK])])
    await checkbox('Milk')
    expect(await axe(container)).toHaveNoViolations()
  })

  it('without a household: starts one', async () => {
    const user = userEvent.setup()
    renderPage([
      household(null),
      {
        request: { query: CREATE_HOUSEHOLD },
        result: { data: { createHousehold: home(1) } }
      },
      household(home(1)),
      items([])
    ])
    await user.click(
      await screen.findByRole('button', { name: 'Start a household' })
    )
    expect(await screen.findByText('ABCD2345')).toBeInTheDocument()
  })

  it('without a household: joins with a code', async () => {
    const user = userEvent.setup()
    renderPage([
      household(null),
      {
        request: { query: JOIN_HOUSEHOLD, variables: { code: 'abcd2345' } },
        result: { data: { joinHousehold: home(2) } }
      },
      household(home(2)),
      items([MILK])
    ])
    await user.type(await screen.findByLabelText('Invite code'), ' abcd2345 ')
    await user.click(screen.getByRole('button', { name: 'Join' }))
    expect(await checkbox('Milk')).toBeInTheDocument()
  })

  it('a code that does not work says so, and a blank one is not sent', async () => {
    const user = userEvent.setup()
    renderPage([
      household(null),
      {
        request: { query: JOIN_HOUSEHOLD, variables: { code: 'NOPE' } },
        error: new Error('No household has that invite code')
      }
    ])
    const field = await screen.findByLabelText('Invite code')
    await user.type(field, '   {Enter}')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.clear(field)
    await user.type(field, 'NOPE{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That code did not work. Check it and try again.'
    )
  })

  it('leaving goes back to start or join', async () => {
    const user = userEvent.setup()
    renderPage([
      household(home(2)),
      items([MILK]),
      {
        request: { query: LEAVE_HOUSEHOLD },
        result: { data: { leaveHousehold: true } }
      },
      household(null)
    ])
    await checkbox('Milk')
    await user.click(screen.getByRole('button', { name: 'Leave household' }))
    expect(
      await screen.findByRole('button', { name: 'Start a household' })
    ).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('polls: a change made elsewhere shows up within ten seconds, with no WebSocket', async () => {
    expect(POLL_INTERVAL_MS).toBeGreaterThanOrEqual(5000)
    expect(POLL_INTERVAL_MS).toBeLessThanOrEqual(10000)
    jest.useFakeTimers()
    renderPage([
      household(home(1)),
      items([MILK]),
      household(home(2)),
      items([MILK, item('i2', 'Bread')])
    ])
    await act(async () => {
      await jest.advanceTimersByTimeAsync(100)
    })
    await act(async () => {
      await jest.advanceTimersByTimeAsync(100)
    })
    expect(screen.getByRole('checkbox', { name: 'Milk' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Bread' })).toBeNull()
    await act(async () => {
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS)
    })
    expect(screen.getByRole('checkbox', { name: 'Bread' })).toBeInTheDocument()
    expect(screen.getByText('2 people in this household')).toBeInTheDocument()
  })

  it('a poll that fails keeps showing the last list', async () => {
    jest.useFakeTimers()
    renderPage([
      household(home(1)),
      items([MILK]),
      failing(GET_HOUSEHOLD),
      failing(GET_HOUSEHOLD_ITEMS)
    ])
    await act(async () => {
      await jest.advanceTimersByTimeAsync(100)
    })
    await act(async () => {
      await jest.advanceTimersByTimeAsync(100)
    })
    await act(async () => {
      await jest.advanceTimersByTimeAsync(POLL_INTERVAL_MS + 100)
    })
    expect(screen.getByRole('checkbox', { name: 'Milk' })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('when it cannot load at all: says so and tries again on request', async () => {
    const user = userEvent.setup()
    renderPage([failing(GET_HOUSEHOLD), household(home(1)), items([MILK])])
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load your household.'
    )
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await checkbox('Milk')).toBeInTheDocument()
  })

  it('when the list cannot load: says so, and tries again on request', async () => {
    const user = userEvent.setup()
    renderPage([
      household(home(1)),
      failing(GET_HOUSEHOLD_ITEMS),
      household(home(1)),
      items([MILK])
    ])
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load your household.'
    )
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await checkbox('Milk')).toBeInTheDocument()
  })

  describe('optimistic updates', () => {
    const base = [household(home(2)), items([MILK])]

    it('an added item shows at once, then is confirmed', async () => {
      const user = userEvent.setup()
      renderPage([
        ...base,
        {
          request: {
            query: ADD_HOUSEHOLD_ITEM,
            variables: { name: 'Eggs', ingredientId: null }
          },
          result: { data: { addHouseholdItem: item('i9', 'Eggs') } },
          delay: 300
        }
      ])
      await checkbox('Milk')
      await user.type(screen.getByLabelText('Add an item'), '  Eggs {Enter}')
      expect(screen.getByRole('checkbox', { name: 'Eggs' })).toBeInTheDocument()
      expect(screen.getByLabelText('Add an item')).toHaveValue('')
      await waitFor(() =>
        expect(screen.getAllByRole('checkbox')).toHaveLength(2)
      )
      expect(screen.getByRole('checkbox', { name: 'Eggs' })).toBeInTheDocument()
    })

    it('a blank item is not added', async () => {
      const user = userEvent.setup()
      renderPage(base)
      await checkbox('Milk')
      await user.type(screen.getByLabelText('Add an item'), '  {Enter}')
      expect(screen.getAllByRole('checkbox')).toHaveLength(1)
    })

    it('an add the server refuses is taken back, with a message', async () => {
      const user = userEvent.setup()
      renderPage([
        ...base,
        {
          request: {
            query: ADD_HOUSEHOLD_ITEM,
            variables: { name: 'Eggs', ingredientId: null }
          },
          error: new Error('nope'),
          delay: 100
        }
      ])
      await checkbox('Milk')
      await user.type(screen.getByLabelText('Add an item'), 'Eggs{Enter}')
      expect(screen.getByRole('checkbox', { name: 'Eggs' })).toBeInTheDocument()
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That change did not save, so the list is back as it was.'
      )
      expect(screen.queryByRole('checkbox', { name: 'Eggs' })).toBeNull()
    })

    it('a tick shows at once and a later success clears an old message', async () => {
      const user = userEvent.setup()
      renderPage([
        ...base,
        {
          request: {
            query: SET_HOUSEHOLD_ITEM_CHECKED,
            variables: { itemId: 'i1', checked: true }
          },
          error: new Error('nope'),
          delay: 100
        },
        {
          request: {
            query: SET_HOUSEHOLD_ITEM_CHECKED,
            variables: { itemId: 'i1', checked: true }
          },
          result: {
            data: { setHouseholdItemChecked: item('i1', 'Milk', true) }
          },
          delay: 100
        }
      ])
      const milk = await checkbox('Milk')
      await user.click(milk)
      expect(milk).toBeChecked()
      expect(await screen.findByRole('alert')).toBeInTheDocument()
      await waitFor(() => expect(milk).not.toBeChecked())
      await user.click(milk)
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(milk).toBeChecked()
      await act(async () => {
        await new Promise((done) => setTimeout(done, 200))
      })
      expect(milk).toBeChecked()
    })

    it('a removed item goes at once; a refused removal brings it back', async () => {
      const user = userEvent.setup()
      renderPage([
        ...base,
        {
          request: {
            query: REMOVE_HOUSEHOLD_ITEM,
            variables: { itemId: 'i1' }
          },
          error: new Error('nope'),
          delay: 100
        }
      ])
      await checkbox('Milk')
      await user.click(screen.getByRole('button', { name: 'Remove Milk' }))
      expect(screen.queryByRole('checkbox', { name: 'Milk' })).toBeNull()
      expect(await screen.findByRole('alert')).toBeInTheDocument()
      expect(await checkbox('Milk')).toBeInTheDocument()
    })

    it('a removal that works stays removed', async () => {
      const user = userEvent.setup()
      renderPage([
        ...base,
        {
          request: {
            query: REMOVE_HOUSEHOLD_ITEM,
            variables: { itemId: 'i1' }
          },
          result: { data: { removeHouseholdItem: true } }
        }
      ])
      await checkbox('Milk')
      await user.click(screen.getByRole('button', { name: 'Remove Milk' }))
      await act(async () => {
        await new Promise((done) => setTimeout(done, 50))
      })
      expect(screen.queryByRole('checkbox')).toBeNull()
      expect(screen.getByText('Nothing on the list yet.')).toBeInTheDocument()
    })
  })
})
