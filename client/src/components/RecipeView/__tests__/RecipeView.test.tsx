import '@testing-library/jest-dom'
import type { FC } from 'react'
import { useState } from 'react'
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
import { RecipeFullScreen } from '../RecipeViewFrame'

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

describe('RecipeFullScreen', () => {
  const Harness: FC<{ recipeId: string; title: string }> = ({
    recipeId,
    title
  }) => {
    const [open, setOpen] = useState(true)
    return (
      <LocaleBoundary locale="en">
        <button
          type="button"
          onClick={() => setOpen(true)}
        >
          Reopen
        </button>
        {open && (
          <RecipeFullScreen
            recipeId={recipeId}
            title={title}
            isOpen={open}
            onClose={() => setOpen(false)}
          >
            <p>Method goes here</p>
          </RecipeFullScreen>
        )}
      </LocaleBoundary>
    )
  }

  it('shows the details and the catalogue story for a matched recipe in the full-screen dialog', async () => {
    const mock = respond()
    render(
      <Harness
        recipeId="spaghetti-bolognese"
        title="Spaghetti bolognese"
      />
    )
    const dialog = await screen.findByRole('dialog', {
      name: 'Spaghetti bolognese'
    })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(within(dialog).getByText('Method goes here')).toBeInTheDocument()
    expect(
      await within(dialog).findByText('Classic ragù with pasta')
    ).toBeInTheDocument()
    expect(mock).toHaveBeenCalledWith('/dishStories/s.json')
    expect(
      screen.queryByRole('button', { name: /Open .* full screen/ })
    ).toBeNull()
  })

  it('shows a recipe without catalogue metadata without fetching a story', async () => {
    const mock = respond()
    render(
      <Harness
        recipeId="dahl"
        title="Red lentil dahl"
      />
    )
    const dialog = await screen.findByRole('dialog', {
      name: 'Red lentil dahl'
    })
    expect(within(dialog).getByText('Method goes here')).toBeInTheDocument()
    expect(mock).not.toHaveBeenCalled()
    expect(screen.queryByTestId('dish-story')).toBeNull()
  })

  it('closes with Close, and can be opened again', async () => {
    respond()
    const user = userEvent.setup()
    render(
      <Harness
        recipeId="spaghetti-bolognese"
        title="Spaghetti bolognese"
      />
    )
    const dialog = await screen.findByRole('dialog', {
      name: 'Spaghetti bolognese'
    })
    await user.click(
      within(dialog).getByRole('button', { name: 'Close Spaghetti bolognese' })
    )
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByText('Method goes here')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Reopen' }))
    expect(
      await screen.findByRole('dialog', { name: 'Spaghetti bolognese' })
    ).toBeInTheDocument()
  })

  it('closes on Escape', async () => {
    respond()
    const user = userEvent.setup()
    render(
      <Harness
        recipeId="custom-import"
        title="My imported soup"
      />
    )
    await screen.findByRole('dialog', { name: 'My imported soup' })
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('wraps long stored what and how text instead of letting it overflow', async () => {
    respond()
    render(
      <Harness
        recipeId="spaghetti-bolognese"
        title="Spaghetti bolognese"
      />
    )
    const what = await screen.findByText('Classic ragù with pasta')
    expect(what.tagName).toBe('DD')
    expect(what.className).toContain('[overflow-wrap:anywhere]')
    expect(what.className).toContain('whitespace-pre-wrap')
  })
})
