import '@testing-library/jest-dom'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { LocaleBoundary } from '../../../i18n'
import { DishDetailPage, DishesPage, clearDishIndexCache } from '../DishesPage'

type Row = {
  id: string
  name: string
  cuisine: string
  category: string
  score: 3 | 4 | 5
  nameLine?: string
  aliases?: string[]
  description?: string
  family?: string
  sources: { title: string; url: string }[]
}

const full: Row = {
  id: 'alpha',
  name: 'Alpha',
  cuisine: 'French',
  category: 'stew',
  score: 5,
  nameLine: 'Named for a place.',
  aliases: ['Alfa'],
  description: 'A stew.',
  family: 'stews',
  sources: [{ title: 'Own book', url: 'https://example.com/alpha' }]
}

const sibling: Row = {
  id: 'beta',
  name: 'Beta',
  cuisine: 'French',
  category: 'stew',
  score: 4,
  family: 'stews',
  sources: [{ title: 'Reference', url: 'https://example.com/beta' }]
}

const bare: Row = {
  id: 'zebra',
  name: 'Zebra',
  cuisine: 'Unspecified',
  category: '',
  score: 3,
  sources: []
}

const fillers: Row[] = Array.from({ length: 38 }, (_, index) => ({
  id: `filler-${index}`,
  name: `Filler ${String(index).padStart(2, '0')}`,
  cuisine: 'French',
  category: 'soup',
  score: 4,
  sources: [{ title: 'Page', url: `https://example.com/f/${index}` }]
}))

const rows = [full, sibling, bare, ...fillers]
const originalFetch = global.fetch

const respond = (body: Row[] | Error, ok = true) => {
  global.fetch = jest.fn(() => {
    if (body instanceof Error) return Promise.reject(body)
    return Promise.resolve({
      ok,
      json: async () => body
    })
  }) as typeof fetch
}

const renderAt = (path: string) =>
  render(
    <LocaleBoundary locale="en">
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route
            path="/dishes"
            element={<DishesPage />}
          />
          <Route
            path="/dishes/:id"
            element={<DishDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    </LocaleBoundary>
  )

describe('dish view', () => {
  beforeEach(() => {
    localStorage.clear()
    clearDishIndexCache()
  })

  afterEach(() => {
    global.fetch = originalFetch
    clearDishIndexCache()
  })

  it('lists the stored dishes and filters them', async () => {
    respond(rows)
    const user = userEvent.setup()
    renderAt('/dishes')
    expect(
      await screen.findByRole('link', { name: /Alpha/ })
    ).toBeInTheDocument()
    expect(screen.getByText('41 dishes')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Alpha/ })).toHaveTextContent(
      'French · stew'
    )
    await user.click(screen.getByRole('button', { name: 'Show more' }))
    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull()
    expect(screen.getByRole('link', { name: /Zebra/ })).toHaveTextContent(
      'Unspecified'
    )
    expect(screen.getByRole('link', { name: /Zebra/ })).not.toHaveTextContent(
      '·'
    )
    await user.selectOptions(screen.getByLabelText('Cuisine'), 'Unspecified')
    expect(screen.getByRole('link', { name: /Zebra/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Alpha/ })).toBeNull()
    await user.selectOptions(screen.getByLabelText('Category'), 'soup')
    expect(screen.getByText('No dishes match.')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Cuisine'), '')
    await user.selectOptions(screen.getByLabelText('Category'), '')
    await user.type(
      screen.getByRole('searchbox', { name: 'Search dishes' }),
      'zzzz'
    )
    expect(screen.getByText('No dishes match.')).toBeInTheDocument()
    fireEvent.submit(screen.getByRole('search'))
    expect(
      screen.getByRole('searchbox', { name: 'Search dishes' })
    ).toHaveValue('zzzz')
  })

  it('uses the cached index on the next page', async () => {
    respond(rows)
    renderAt('/dishes')
    await screen.findByRole('link', { name: /Alpha/ })
    renderAt('/dishes/alpha')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alpha' })
    ).toBeInTheDocument()
    /* the index once, plus the dish's story shard, loaded when the dish opens */
    expect(global.fetch).toHaveBeenCalledTimes(2)
    expect(global.fetch).toHaveBeenCalledWith('/dishStories/a.json')
  })

  it('says when the index does not load', async () => {
    respond(rows, false)
    renderAt('/dishes')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The dish index did not load.'
    )
  })

  it('ignores a late index after leaving the list', async () => {
    let settle: (value: {
      ok: boolean
      json: () => Promise<Row[]>
    }) => void = () => undefined
    global.fetch = jest.fn(
      () =>
        new Promise((resolve) => {
          settle = resolve as unknown as typeof settle
        })
    ) as typeof fetch
    const view = renderAt('/dishes')
    expect(
      screen
        .getAllByRole('status')
        .some((el) => el.textContent === 'Loading dishes.')
    ).toBe(true)
    view.unmount()
    await act(async () => {
      settle({ ok: true, json: async () => rows })
    })
  })

  it('ignores a late failure after leaving the list', async () => {
    let fail: (error: Error) => void = () => undefined
    global.fetch = jest.fn(
      () =>
        new Promise((_, reject) => {
          fail = reject
        })
    ) as typeof fetch
    const view = renderAt('/dishes')
    expect(screen.getByText('Loading dishes.')).toBeInTheDocument()
    view.unmount()
    await act(async () => {
      fail(new Error('network'))
    })
  })

  it('shows a score 5 dish with its stored name line', async () => {
    respond(rows)
    renderAt('/dishes/alpha')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alpha' })
    ).toBeInTheDocument()
    expect(screen.getByText('Named for a place.')).toBeInTheDocument()
    expect(screen.getByText('Alfa')).toBeInTheDocument()
    expect(screen.getByText('A stew.')).toBeInTheDocument()
    expect(
      screen.getByText(
        "A source from this dish's own tradition names it. Own book."
      )
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Beta' })).toHaveAttribute(
      'href',
      '/dishes/beta'
    )
    expect(screen.getByRole('link', { name: 'Own book' })).toHaveAttribute(
      'href',
      'https://example.com/alpha'
    )
    expect(document.title).toBe('Alpha')
  })

  it('shows a score 4 dish without inventing a name line', async () => {
    respond(rows)
    renderAt('/dishes/beta')
    expect(
      await screen.findByText(/An opened reference names it and one cuisine/)
    ).toBeInTheDocument()
    expect(screen.getByText(/Reference\./)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Other names' })).toBeNull()
    expect(document.title).toBe('Beta')
  })

  it('shows an Unspecified score 3 dish with no source line', async () => {
    respond(rows)
    renderAt('/dishes/zebra')
    expect(
      await screen.findByText(/No single cuisine is stated/)
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Sources' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Related dishes' })).toBeNull()
    expect(screen.queryByText(/^Category/)).toBeNull()
    expect(document.title).toBe('Zebra')
  })

  it('says when the dish is not in the index', async () => {
    respond(rows)
    renderAt('/dishes/missing')
    expect(
      await screen.findByText('This dish is not in the library view.')
    ).toBeInTheDocument()
    expect(document.title).toBe('This dish is not in the library view.')
  })

  it('says when a dish page cannot load the index', async () => {
    respond(rows, false)
    renderAt('/dishes/alpha')
    expect(
      await screen.findByText('The dish index did not load.')
    ).toBeInTheDocument()
    expect(document.title).toBe('This dish is not in the library view.')
  })

  it('ignores a late index after leaving a dish', async () => {
    let settle: (value: {
      ok: boolean
      json: () => Promise<Row[]>
    }) => void = () => undefined
    global.fetch = jest.fn(
      () =>
        new Promise((resolve) => {
          settle = resolve as unknown as typeof settle
        })
    ) as typeof fetch
    const view = renderAt('/dishes/alpha')
    expect(screen.getByText('Loading dishes.')).toBeInTheDocument()
    expect(document.title).toBe('This dish is not in the library view.')
    view.unmount()
    await act(async () => {
      settle({ ok: true, json: async () => rows })
    })
  })
})
