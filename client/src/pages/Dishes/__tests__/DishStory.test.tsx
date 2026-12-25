import '@testing-library/jest-dom'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { LocaleBoundary } from '../../../i18n'
import { clearStoryCache } from '../../../utils/library/dishStories'
import { DishDetailPage, clearDishIndexCache } from '../DishesPage'

const index = [
  {
    id: 'shaking-beef',
    name: 'Shaking beef',
    cuisine: 'Vietnamese',
    category: 'main',
    score: 4,
    nameLine: 'Named for the pan.',
    description: 'Cubed beef, shaken in the pan.',
    sources: [{ title: 'Reference', url: 'https://example.com/shaking-beef' }]
  },
  {
    id: 'butter-chicken',
    name: 'Butter Chicken',
    cuisine: 'Indian',
    category: 'main',
    score: 4,
    sources: []
  },
  {
    id: 'plain-dish',
    name: 'Plain dish',
    cuisine: 'Unspecified',
    category: '',
    score: 3,
    sources: []
  }
]

const stories: Record<string, unknown> = {
  '/dishStories/s.json': {
    'shaking-beef': {
      who: 'Vietnamese kitchens and pho shops.',
      what: 'Cubed beef sauteed in a wok.',
      where: 'Vietnam',
      how: 'Sautéed.',
      why: 'A main dish.',
      when: 'Any day.',
      disambiguation: 'Not the drink.'
    }
  },
  '/dishStories/b.json': {
    'butter-chicken': { who: 'Indian kitchens.', where: 'India' }
  },
  '/dishStories/p.json': {}
}

const originalFetch = global.fetch

beforeEach(() => {
  clearDishIndexCache()
  clearStoryCache()
  global.fetch = jest.fn((url: string) =>
    Promise.resolve({
      ok: url === '/dishIndex.json' || url in stories,
      json: async () => (url === '/dishIndex.json' ? index : stories[url] ?? {})
    })
  ) as unknown as typeof fetch
})

afterEach(() => {
  global.fetch = originalFetch
  clearDishIndexCache()
  clearStoryCache()
})

const renderDish = (id: string) =>
  render(
    <LocaleBoundary locale="en">
      <MemoryRouter initialEntries={['/dishes/' + id]}>
        <Routes>
          <Route
            path="/dishes/:id"
            element={<DishDetailPage />}
          />
        </Routes>
      </MemoryRouter>
    </LocaleBoundary>
  )

describe('dish detail story and full-screen view', () => {
  it('shows all seven catalogue fields for a dish that has them', async () => {
    renderDish('shaking-beef')
    const story = await screen.findByRole('region', { name: 'About this dish' })
    expect(story.querySelectorAll('[data-story-field]')).toHaveLength(7)
    expect(within(story).getByText('Not the drink.')).toBeInTheDocument()
  })

  it('shows only the fields a dish has', async () => {
    renderDish('butter-chicken')
    const story = await screen.findByRole('region', { name: 'About this dish' })
    expect(
      [...story.querySelectorAll('[data-story-field]')].map((el) =>
        el.getAttribute('data-story-field')
      )
    ).toEqual(['who', 'where'])
  })

  it('shows no story section for a dish without the fields', async () => {
    renderDish('plain-dish')
    await screen.findByRole('heading', { level: 1, name: 'Plain dish' })
    expect(global.fetch).toHaveBeenCalledWith('/dishStories/p.json')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByTestId('dish-story')).toBeNull()
  })

  it('opens the dish full screen with its story, and closes it with Close', async () => {
    const user = userEvent.setup()
    renderDish('shaking-beef')
    await screen.findByRole('region', { name: 'About this dish' })
    await user.click(
      screen.getByRole('button', { name: 'Open Shaking beef full screen' })
    )
    const dialog = await screen.findByRole('dialog', { name: 'Shaking beef' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(within(dialog).getByText('Named for the pan.')).toBeInTheDocument()
    expect(
      within(dialog).getByText('Cubed beef, shaken in the pan.')
    ).toBeInTheDocument()
    expect(
      await within(dialog).findByText('Vietnamese kitchens and pho shops.')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText(/An opened reference names it/)
    ).toBeInTheDocument()
    await user.click(
      within(dialog).getByRole('button', { name: 'Close Shaking beef' })
    )
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens a dish without a name line, description or source full screen, and closes on Escape', async () => {
    const user = userEvent.setup()
    renderDish('plain-dish')
    await screen.findByRole('heading', { level: 1, name: 'Plain dish' })
    await user.click(
      screen.getByRole('button', { name: 'Open Plain dish full screen' })
    )
    const dialog = await screen.findByRole('dialog', { name: 'Plain dish' })
    expect(within(dialog).queryByText('Named for the pan.')).toBeNull()
    expect(
      within(dialog).getByText(/No single cuisine is stated/)
    ).toBeVisible()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
