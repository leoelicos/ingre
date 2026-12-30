import '@testing-library/jest-dom'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from '../../../test/axe'
import { toHaveNoViolations } from 'jest-axe'
import { act } from '@testing-library/react'
import { setLocale } from '../../../i18n/i18n'
import { LocaleBoundary } from '../../../i18n'
import { clearStoryCache } from '../../../utils/library/dishStories'
import { DishStorySection } from '../DishStorySection'
import { FullScreenRecipeModal } from '../FullScreenRecipeModal'
import { RecipeViewFrame } from '../RecipeViewFrame'

expect.extend(toHaveNoViolations)

const originalFetch = global.fetch

const shards: Record<string, Record<string, unknown>> = {
  '/dishStories/s.json': {
    'spag-bol': {
      who: 'Italian kitchens and trattorie.',
      what: 'Classic ragù with pasta',
      where: 'Italy',
      why: 'A main dish.'
    },
    'shaking-beef': {
      who: 'Vietnamese kitchens.',
      what: 'Cubed beef.',
      where: 'Vietnam',
      how: 'Sautéed.',
      why: 'A main dish.',
      when: 'Any day.',
      disambiguation: 'Not the drink.'
    },
    'sparse-dish': { what: 'Only what.', how: null }
  },
  '/dishStories/o.json': {
    'old-fashioned': {
      who: 'Bars.',
      what: 'A whiskey cocktail.',
      disambiguation: 'The Wikipedia title is a disambiguation page.'
    }
  }
}

const respond = () => {
  const mock = jest.fn((url: string) =>
    Promise.resolve({
      ok: url in shards,
      json: async () => shards[url] ?? {}
    })
  )
  global.fetch = mock as unknown as typeof fetch
  return mock
}

beforeEach(() => {
  clearStoryCache()
})

afterEach(() => {
  global.fetch = originalFetch
  clearStoryCache()
})

describe('DishStorySection', () => {
  it('shows all seven fields when the record has them', async () => {
    respond()
    render(
      <LocaleBoundary locale="en">
        <DishStorySection catalogueId="shaking-beef" />
      </LocaleBoundary>
    )
    const section = await screen.findByRole('region', {
      name: 'About this dish'
    })
    for (const [label, text] of [
      ['Who', 'Vietnamese kitchens.'],
      ['What', 'Cubed beef.'],
      ['Where', 'Vietnam'],
      ['How', 'Sautéed.'],
      ['Why', 'A main dish.'],
      ['When', 'Any day.'],
      ['Not to be confused with', 'Not the drink.']
    ]) {
      expect(within(section).getByText(label ?? '')).toBeInTheDocument()
      expect(within(section).getByText(text ?? '')).toBeInTheDocument()
    }
    expect(section.querySelectorAll('[data-story-field]')).toHaveLength(7)
  })

  it('leaves out fields the record does not have', async () => {
    respond()
    render(
      <LocaleBoundary locale="en">
        <DishStorySection catalogueId="spag-bol" />
      </LocaleBoundary>
    )
    const section = await screen.findByTestId('dish-story')
    expect(
      [...section.querySelectorAll('[data-story-field]')].map((el) =>
        el.getAttribute('data-story-field')
      )
    ).toEqual(['who', 'what', 'where', 'why'])
    expect(within(section).queryByText('How')).toBeNull()
    expect(within(section).queryByText('When')).toBeNull()
    expect(within(section).queryByText('Not to be confused with')).toBeNull()
  })

  it('shows nothing for a dish with no story, and fetches nothing without an id', async () => {
    const mock = respond()
    const view = render(
      <LocaleBoundary locale="en">
        <DishStorySection catalogueId="sparse-missing" />
      </LocaleBoundary>
    )
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.queryByTestId('dish-story')).toBeNull()
    view.rerender(
      <LocaleBoundary locale="en">
        <DishStorySection catalogueId={null} />
      </LocaleBoundary>
    )
    expect(mock).toHaveBeenCalledTimes(1)
  })

  it('ignores a story that arrives after the section is gone', async () => {
    respond()
    const view = render(
      <LocaleBoundary locale="en">
        <DishStorySection catalogueId="old-fashioned" />
      </LocaleBoundary>
    )
    view.unmount()
    await Promise.resolve()
  })

  it('uses the Japanese labels', async () => {
    respond()
    act(() => setLocale('ja'))
    render(
      <LocaleBoundary locale="ja">
        <DishStorySection catalogueId="old-fashioned" />
      </LocaleBoundary>
    )
    const section = await screen.findByRole('region', {
      name: 'この料理について'
    })
    expect(within(section).getByText('だれが')).toBeInTheDocument()
    expect(within(section).getByText('混同しやすいもの')).toBeInTheDocument()
    act(() => setLocale('en'))
  })

  it('has no axe violations', async () => {
    respond()
    const { container } = render(
      <LocaleBoundary locale="en">
        <DishStorySection catalogueId="shaking-beef" />
      </LocaleBoundary>
    )
    await screen.findByTestId('dish-story')
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('FullScreenRecipeModal', () => {
  it('is a modal dialog named by the recipe title, with a Close button', async () => {
    const onClose = jest.fn()
    render(
      <LocaleBoundary locale="en">
        <FullScreenRecipeModal
          title="Dahl"
          isOpen
          onClose={onClose}
        >
          <p>Details</p>
        </FullScreenRecipeModal>
      </LocaleBoundary>
    )
    const dialog = await screen.findByRole('dialog', { name: 'Dahl' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(within(dialog).getByText('Details')).toBeInTheDocument()
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Close Dahl' })
    )
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes on Escape', async () => {
    const onClose = jest.fn()
    render(
      <LocaleBoundary locale="en">
        <FullScreenRecipeModal
          title="Dahl"
          isOpen
          onClose={onClose}
        >
          <p>Details</p>
        </FullScreenRecipeModal>
      </LocaleBoundary>
    )
    await screen.findByRole('dialog', { name: 'Dahl' })
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('renders nothing while closed', () => {
    render(
      <LocaleBoundary locale="en">
        <FullScreenRecipeModal
          title="Dahl"
          isOpen={false}
          onClose={jest.fn()}
        >
          <p>Details</p>
        </FullScreenRecipeModal>
      </LocaleBoundary>
    )
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('RecipeViewFrame', () => {
  const renderFrame = (recipeId: string, title: string) =>
    render(
      <LocaleBoundary locale="en">
        <RecipeViewFrame
          recipeId={recipeId}
          title={title}
        >
          <p>Method goes here</p>
        </RecipeViewFrame>
      </LocaleBoundary>
    )

  it('keeps the details inline and adds the catalogue story for a matched recipe', async () => {
    const mock = respond()
    renderFrame('spaghetti-bolognese', 'Spaghetti bolognese')
    expect(screen.getByText('Method goes here')).toBeInTheDocument()
    expect(
      await screen.findByText('Italian kitchens and trattorie.')
    ).toBeInTheDocument()
    expect(mock).toHaveBeenCalledWith('/dishStories/s.json')
  })

  it('does not fetch a story for a recipe without catalogue metadata', () => {
    const mock = respond()
    renderFrame('dahl', 'Red lentil dahl')
    expect(screen.getByText('Method goes here')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Open Red lentil dahl full screen' })
    ).toBeInTheDocument()
    expect(mock).not.toHaveBeenCalled()
    expect(screen.queryByTestId('dish-story')).toBeNull()
  })

  it('opens the full-screen view with the details and story, and closes it with Close', async () => {
    respond()
    const user = userEvent.setup()
    renderFrame('spaghetti-bolognese', 'Spaghetti bolognese')
    const opener = screen.getByRole('button', {
      name: 'Open Spaghetti bolognese full screen'
    })
    await user.click(opener)
    const dialog = await screen.findByRole('dialog', {
      name: 'Spaghetti bolognese'
    })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(within(dialog).getByText('Method goes here')).toBeInTheDocument()
    expect(
      await within(dialog).findByText('Classic ragù with pasta')
    ).toBeInTheDocument()
    /* the inline copy is not rendered twice while the full-screen view is open */
    expect(screen.getAllByText('Method goes here')).toHaveLength(1)
    await user.click(
      within(dialog).getByRole('button', { name: 'Close Spaghetti bolognese' })
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Method goes here')).toBeInTheDocument()
  })

  it('opens full screen for a recipe without a story, and closes on Escape', async () => {
    respond()
    const user = userEvent.setup()
    renderFrame('custom-import', 'My imported soup')
    await user.click(
      screen.getByRole('button', { name: 'Open My imported soup full screen' })
    )
    const dialog = await screen.findByRole('dialog', {
      name: 'My imported soup'
    })
    expect(within(dialog).getByText('Method goes here')).toBeInTheDocument()
    expect(within(dialog).queryByTestId('dish-story')).toBeNull()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
