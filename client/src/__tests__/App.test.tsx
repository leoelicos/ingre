import '@testing-library/jest-dom'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  authHeaders,
  graphqlEndpoint,
  Ingre,
  SiteAnalytics,
  withAuthHeaders
} from '../App'
import { FIRST_RUN_KEY } from '../utils/firstRun/firstRun'
import { clearDishIndexCache } from '../pages/Dishes/DishesPage'

/** A return visit: the first run is over, so the app opens on the list. */
const returning = () => localStorage.setItem(FIRST_RUN_KEY, '"done"')

/** Renders the whole app at a path, as a browser would open it. */
const openAt = (path: string) => {
  window.history.pushState({}, '', path)
  return render(<Ingre />)
}

describe('App', () => {
  beforeEach(() => {
    localStorage.clear()
    returning()
  })

  it("opens the War room from the header, in the page's one main landmark (#207)", async () => {
    openAt('/')
    await userEvent
      .setup()
      .click(screen.getByRole('link', { name: 'War room' }))
    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'War room'
    })
    expect(screen.getByRole('main')).toContainElement(heading)
    expect(
      screen.getByRole('searchbox', { name: 'Search, type or paste a list' })
    ).toBeInTheDocument()
  })

  it('opens on the one page: the header, Recipes, Ingredients and the FAB, no search (#164, #179, #192)', () => {
    openAt('/')
    expect(screen.getByRole('link', { name: 'INGRE' })).toHaveAttribute(
      'href',
      '/'
    )
    expect(screen.queryByRole('searchbox')).toBeNull()
    expect(screen.getByRole('button', { name: 'Account' })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Shopping list' })
    ).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Explore' })).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Add a recipe' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 2, name: 'Ingredients' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 2, name: 'Recipes' })
    ).toBeInTheDocument()
    expect(screen.queryByText('At home')).not.toBeInTheDocument()
    expect(screen.queryByText('At the shop')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Home' })).toBeNull()
  })

  it('old Saved links open the page with the Saved filter on (#160)', () => {
    openAt('/saved')
    expect(window.location.pathname).toBe('/')
    expect(window.location.search).toBe('?saved=1')
    expect(screen.getByRole('switch', { name: 'Saved' })).toBeChecked()
  })

  it.each(['/ingredients', '/tapoff'])(
    'the old step address %s redirects to the one page (#179)',
    (path) => {
      openAt(`${path}?q=dahl`)
      expect(window.location.pathname).toBe('/')
      expect(window.location.search).toBe('?q=dahl')
      expect(
        screen.getByRole('heading', { level: 1, name: 'Shopping list' })
      ).toBeInTheDocument()
    }
  )

  it('builds the graphql endpoint for each environment', () => {
    expect(graphqlEndpoint('production', '')).toBe(
      'https://ingre-backend.onrender.com/graphql'
    )
    expect(graphqlEndpoint('test', '')).toBe('http://localhost:3001/graphql')
    expect(graphqlEndpoint('development', '')).toBe(
      'http://localhost:3001/graphql'
    )
  })

  it('uses the override when one is set (the e2e server)', () => {
    expect(
      graphqlEndpoint('development', 'http://localhost:4311/graphql')
    ).toBe('http://localhost:4311/graphql')
  })

  it('adds a bearer token when one is stored', async () => {
    localStorage.setItem('id_token', 'abc')
    expect(authHeaders({ accept: 'json' })).toEqual({
      headers: { accept: 'json', authorization: 'Bearer abc' }
    })
    expect(
      (await withAuthHeaders({}, { headers: { accept: 'json' } })).headers[
        'authorization'
      ]
    ).toBe('Bearer abc')
  })

  it('prefers the Firebase ID token to a legacy one', () => {
    localStorage.setItem('id_token', 'abc')
    expect(authHeaders(undefined, 'firebase-id-token')).toEqual({
      headers: { authorization: 'Bearer firebase-id-token' }
    })
  })

  it('uses an empty authorization header without a token', async () => {
    expect(authHeaders(undefined)).toEqual({ headers: { authorization: '' } })
    expect((await withAuthHeaders({}, {})).headers['authorization']).toBe('')
  })
})

describe('App first run (#211)', () => {
  beforeEach(() => localStorage.clear())

  it('a first visit opens on the landing, without the header', () => {
    openAt('/')
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /organised ingredient lists/
      })
    ).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })

  it('/setup shows the three questions again for a return visit', async () => {
    returning()
    openAt('/setup')
    expect(await screen.findByText('Step 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('banner')).toBeInTheDocument()
  })
})

describe('App skip link (#131)', () => {
  beforeEach(returning)

  it('the first Tab on a page lands on "Skip to content", which targets the main landmark', async () => {
    const user = userEvent.setup()
    window.history.pushState({}, '', '/login')
    render(<Ingre />)
    await screen.findByRole('heading', { name: /log in/i })
    await user.tab()
    const link = screen.getByRole('link', { name: 'Skip to content' })
    expect(link).toHaveFocus()
    await user.click(link)
    expect(screen.getByRole('main')).toHaveFocus()
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main')
  })

  it('on the list page, Skip to content lands on the list column, beside the Explore drawer (#131, #181)', async () => {
    const user = userEvent.setup()
    openAt('/')
    await user.tab()
    await user.keyboard('{Enter}')
    const main = screen.getByRole('main')
    expect(main).toHaveFocus()
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(main).toContainElement(
      screen.getByRole('heading', { level: 2, name: 'Ingredients' })
    )
  })
})

describe('SiteAnalytics (#177)', () => {
  const insightsScripts = () =>
    Array.from(document.querySelectorAll('script')).filter((s) =>
      /insights|vercel-scripts/.test(s.src)
    )

  it('renders nothing outside the production build', () => {
    const { container } = render(<SiteAnalytics mode="test" />)
    expect(container).toBeEmptyDOMElement()
    expect(insightsScripts()).toEqual([])
  })

  it('adds the Vercel Analytics script in the production build', async () => {
    render(<SiteAnalytics mode="production" />)
    await waitFor(() => {
      expect(insightsScripts()).toHaveLength(1)
    })
  })
})

describe('dish routes', () => {
  const originalFetch = global.fetch

  beforeEach(() => {
    localStorage.clear()
    returning()
    clearDishIndexCache()
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => [
        {
          id: 'biryani',
          name: 'Biryani',
          cuisine: 'Indian',
          category: 'main',
          score: 4,
          sources: [
            {
              title: 'Wikipedia: Biryani',
              url: 'https://en.wikipedia.org/wiki/Biryani'
            }
          ]
        }
      ]
    })) as unknown as typeof fetch
  })

  afterEach(() => {
    global.fetch = originalFetch
    clearDishIndexCache()
  })

  it('opens the dish index', async () => {
    openAt('/dishes')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Dishes' })
    ).toBeInTheDocument()
  })

  it('opens one dish', async () => {
    openAt('/dishes/biryani')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Biryani' })
    ).toBeInTheDocument()
  })
})

const FLAGGED: Readonly<Record<string, string>> = {
  '/cook/dahl': 'cookmode',
  '/import': 'recipeimport',
  '/household': 'household',
  '/admin/brand-health': 'brandhealth',
  '/owner': 'analytics',
  '/help': 'help'
}

describe('lazy route code-splitting', () => {
  beforeEach(() => {
    localStorage.clear()
    returning()
  })

  it.each([
    '/cook/dahl',
    '/demo',
    '/ideas',
    '/import',
    '/household',
    '/admin/brand-health',
    '/owner',
    '/signup',
    '/help'
  ])('loads %s lazily inside Suspense', async (path) => {
    const flag = FLAGGED[path]
    if (flag !== undefined)
      localStorage.setItem('ingre.flags', JSON.stringify([flag]))
    openAt(path)
    await waitFor(() => {
      const headings = screen.queryAllByRole('heading')
      const mains = screen.queryAllByRole('main')
      expect(headings.length + mains.length).toBeGreaterThan(0)
    })
  })

  it('loads flagged shell widgets lazily when enabled', async () => {
    localStorage.setItem('ingre.flags', '["credits","voicecommands"]')
    openAt('/')
    expect(
      await screen.findByRole('button', { name: 'Voice commands' })
    ).toBeInTheDocument()
    expect(await screen.findByRole('contentinfo')).toBeInTheDocument()
  })

  it('B.9: loads the pending-sync status lazily only with the offlinesync flag', async () => {
    localStorage.setItem(
      'ingre.syncQueue',
      JSON.stringify([
        {
          clientId: 'c1',
          key: 'saved-remove:a',
          kind: 'removeRecipe',
          payload: { recipeId: 'a' },
          updatedAt: 1
        }
      ])
    )
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: false
    })
    try {
      localStorage.setItem('ingre.flags', '["offlinesync"]')
      openAt('/')
      expect(await screen.findByText(/1 change waiting to sync/)).toBeVisible()
    } finally {
      Object.defineProperty(navigator, 'onLine', {
        configurable: true,
        value: true
      })
    }
  })

  it('B.9: flag off, no pending-sync status even with queued changes', async () => {
    localStorage.setItem(
      'ingre.syncQueue',
      JSON.stringify([
        {
          clientId: 'c1',
          key: 'k',
          kind: 'removeRecipe',
          payload: { recipeId: 'a' },
          updatedAt: 1
        }
      ])
    )
    openAt('/')
    await screen.findAllByRole('heading')
    expect(screen.queryByText(/waiting to sync/)).toBeNull()
  })
})
